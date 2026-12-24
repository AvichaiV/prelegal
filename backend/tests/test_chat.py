"""Unit and route tests for the Mutual NDA AI chat endpoint."""

import json
import os
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import chat as chat_module
from app.chat import (
    EXTRA_BODY,
    FALLBACK_UPDATE_REPLY,
    LLM_TIMEOUT_SECONDS,
    MODEL,
    LlmChatResult,
    LlmMndaUpdates,
    LlmPartyUpdates,
    build_llm_messages,
    normalize_mnda_updates,
)
from app.config import load_settings
from app.schemas import ChatMessage, MndaValuesPayload, TermPayload


def _fake_completion_response(payload: dict[str, Any] | str | None) -> Any:
    content = payload if isinstance(payload, str) or payload is None else json.dumps(payload)
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])


def _empty_party() -> dict[str, None]:
    return {
        "company": None,
        "printName": None,
        "title": None,
        "noticeAddress": None,
        "date": None,
    }


def _empty_updates(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "purpose": None,
        "effectiveDate": None,
        "mndaTermKind": None,
        "mndaTermYears": None,
        "confidentialityTermKind": None,
        "confidentialityTermYears": None,
        "governingLaw": None,
        "jurisdiction": None,
        "modifications": None,
        "party1": _empty_party(),
        "party2": _empty_party(),
    }
    base.update(overrides)
    return base


def test_normalize_mnda_updates_clamps_years_and_filters_invalid_dates() -> None:
    raw = LlmMndaUpdates(
        purpose="  Joint AI pilot  ",
        effectiveDate="2026-12-25",
        mndaTermKind="expires",
        mndaTermYears=150,
        confidentialityTermKind="perpetuity",
        governingLaw="Delaware",
        jurisdiction="New Castle County, Delaware",
        modifications="",
        party1=LlmPartyUpdates(company="Acme Corp", date="not-a-date"),
        party2=LlmPartyUpdates(company="Beta LLC", title="CTO", date="2026-12-26"),
    )

    updates = normalize_mnda_updates(raw, MndaValuesPayload())
    assert updates == {
        "purpose": "Joint AI pilot",
        "effectiveDate": "2026-12-25",
        "mndaTerm": {"kind": "expires", "years": 99},
        "confidentialityTerm": {"kind": "perpetuity"},
        "governingLaw": "Delaware",
        "jurisdiction": "New Castle County, Delaware",
        "modifications": "",
        "party1": {"company": "Acme Corp"},
        "party2": {"company": "Beta LLC", "title": "CTO", "date": "2026-12-26"},
    }


def test_normalize_mnda_updates_handles_until_terminated_and_fallback_years() -> None:
    raw = LlmMndaUpdates(
        mndaTermKind="until_terminated",
        confidentialityTermYears=0,
        party1=LlmPartyUpdates(),
        party2=LlmPartyUpdates(),
    )
    assert normalize_mnda_updates(raw, MndaValuesPayload()) == {
        "mndaTerm": {"kind": "until_terminated"},
        "confidentialityTerm": {"kind": "fixed", "years": 1},
    }

    raw_fallback = LlmMndaUpdates(
        mndaTermKind="expires",
        party1=LlmPartyUpdates(),
        party2=LlmPartyUpdates(),
    )
    current = MndaValuesPayload(mndaTerm=TermPayload(kind="expires", years=4))
    assert normalize_mnda_updates(raw_fallback, current) == {
        "mndaTerm": {"kind": "expires", "years": 4},
    }


def test_build_llm_messages_wraps_current_values_and_strips_unknown_keys() -> None:
    payload = MndaValuesPayload.model_validate(
        {"governingLaw": "Delaware", "injectedKey": "ignore-me"}
    )
    messages = build_llm_messages(
        [ChatMessage(role="user", content="We are Acme Corp.")],
        payload,
        today=date(2026, 12, 24),
    )
    assert messages[0]["role"] == "system"
    assert "2026-12-24" in messages[0]["content"]
    assert "<current_values>" in messages[0]["content"]
    assert '"governingLaw": "Delaware"' in messages[0]["content"]
    assert "injectedKey" not in messages[0]["content"]
    assert messages[1] == {"role": "user", "content": "We are Acme Corp."}


def test_post_chat_calls_cerebras_litellm_and_returns_updates(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, Any] = {}

    def fake_completion(**kwargs: Any) -> Any:
        captured.update(kwargs)
        party1 = _empty_party()
        party1["company"] = "Acme Corp"
        return _fake_completion_response(
            {
                "assistant_message": "Got it! I set Party 1 to Acme Corp and Governing Law to Delaware.",
                "updates": _empty_updates(governingLaw="Delaware", party1=party1),
            }
        )

    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setattr(chat_module, "completion", fake_completion)

    response = client.post(
        "/api/chat",
        json={
            "messages": [{"role": "user", "content": "Party 1 is Acme Corp in Delaware."}],
            "current_values": {"governingLaw": ""},
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert "Acme Corp" in body["assistant_message"]
    assert body["updates"] == {
        "governingLaw": "Delaware",
        "party1": {"company": "Acme Corp"},
    }

    assert captured["model"] == MODEL
    assert captured["extra_body"] == EXTRA_BODY
    assert captured["reasoning_effort"] == "low"
    assert captured["response_format"] is LlmChatResult
    assert captured["timeout"] == LLM_TIMEOUT_SECONDS


def test_post_chat_handles_empty_assistant_message(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    # Empty message WITH updates uses non-empty fallback so future turns stay valid
    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response(
            {"assistant_message": "   ", "updates": _empty_updates(governingLaw="Texas")}
        ),
    )
    with_updates = client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Texas law"}], "current_values": {}},
    )
    assert with_updates.status_code == 200
    assert with_updates.json()["assistant_message"] == FALLBACK_UPDATE_REPLY

    # Empty message WITHOUT updates returns 502
    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response(
            {"assistant_message": "  ", "updates": _empty_updates()}
        ),
    )
    without_updates = client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Hi"}], "current_values": {}},
    )
    assert without_updates.status_code == 502


def test_post_chat_returns_503_when_api_key_missing(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    response = client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
    )
    assert response.status_code == 503


def test_post_chat_returns_502_on_upstream_error_or_malformed_json(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    def failing_completion(**_: Any) -> Any:
        raise RuntimeError("Upstream down")

    monkeypatch.setattr(chat_module, "completion", failing_completion)
    assert (
        client.post(
            "/api/chat",
            json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
        ).status_code
        == 502
    )

    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response("{not valid json"),
    )
    assert (
        client.post(
            "/api/chat",
            json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
        ).status_code
        == 502
    )


def test_post_chat_returns_422_on_empty_messages(client: TestClient) -> None:
    response = client.post("/api/chat", json={"messages": [], "current_values": {}})
    assert response.status_code == 422


def test_load_settings_loads_dotenv_without_overriding_existing_env(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    (tmp_path / ".env").write_text(
        "OPENROUTER_API_KEY=from-dotenv\nPRELEGAL_TEST_VAR=loaded\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("REPO_ROOT", str(tmp_path))
    monkeypatch.setenv("OPENROUTER_API_KEY", "from-env")
    monkeypatch.setenv("PRELEGAL_TEST_VAR", "")
    monkeypatch.delenv("PRELEGAL_TEST_VAR")

    load_settings()
    assert os.environ["OPENROUTER_API_KEY"] == "from-env"
    assert os.environ["PRELEGAL_TEST_VAR"] == "loaded"
