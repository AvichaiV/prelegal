"""Unit and route tests for multi-document AI chat and document registry integrity."""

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
    LlmFieldUpdate,
    LlmPartyUpdates,
    build_llm_messages,
    normalize_document_updates,
)
from app.config import load_settings
from app.document_registry import DOCUMENT_REGISTRY, DOCUMENT_SPECS
from app.schemas import ChatMessage, DocumentValuesPayload, TermPayload
from app.templates import load_catalog

REPO_ROOT = Path(__file__).resolve().parents[2]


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


def _llm_payload(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "assistant_message": "Updated your agreement.",
        "document_type": None,
        "suggested_document_type": None,
        "field_updates": [],
        "mndaTermKind": None,
        "mndaTermYears": None,
        "confidentialityTermKind": None,
        "confidentialityTermYears": None,
        "party1": _empty_party(),
        "party2": _empty_party(),
    }
    base.update(overrides)
    return base


def test_document_registry_matches_catalog_and_templates() -> None:
    assert len(DOCUMENT_SPECS) == 11
    catalog_files = {entry.filename for entry in load_catalog(REPO_ROOT)}
    for spec in DOCUMENT_SPECS:
        assert spec.filename in catalog_files
        assert (REPO_ROOT / "templates" / spec.filename).is_file()


def test_normalize_mnda_updates_clamps_years_and_filters_invalid_dates() -> None:
    raw = LlmChatResult(
        assistant_message="Done.",
        document_type="mutual-nda",
        field_updates=[
            LlmFieldUpdate(key="purpose", value="  Joint AI pilot  "),
            LlmFieldUpdate(key="effectiveDate", value="2026-12-25"),
            LlmFieldUpdate(key="governingLaw", value="Delaware"),
            LlmFieldUpdate(key="jurisdiction", value="New Castle County, Delaware"),
            LlmFieldUpdate(key="modifications", value=""),
            LlmFieldUpdate(key="unknownField", value="ignored"),
        ],
        mndaTermKind="expires",
        mndaTermYears=150,
        confidentialityTermKind="perpetuity",
        party1=LlmPartyUpdates(company="Acme Corp", date="not-a-date"),
        party2=LlmPartyUpdates(company="Beta LLC", title="CTO", date="2026-12-26"),
    )

    updates = normalize_document_updates(raw, "mutual-nda", DocumentValuesPayload())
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


def test_normalize_mnda_until_terminated_and_fallback_years() -> None:
    raw = LlmChatResult(
        assistant_message="Done.",
        document_type="mutual-nda",
        field_updates=[],
        mndaTermKind="until_terminated",
        confidentialityTermYears=0,
        party1=LlmPartyUpdates(),
        party2=LlmPartyUpdates(),
    )
    assert normalize_document_updates(raw, "mutual-nda", DocumentValuesPayload()) == {
        "mndaTerm": {"kind": "until_terminated"},
        "confidentialityTerm": {"kind": "fixed", "years": 1},
    }

    raw_fallback = LlmChatResult(
        assistant_message="Done.",
        document_type="mutual-nda",
        field_updates=[],
        mndaTermKind="expires",
        party1=LlmPartyUpdates(),
        party2=LlmPartyUpdates(),
    )
    current = DocumentValuesPayload(mndaTerm=TermPayload(kind="expires", years=4))
    assert normalize_document_updates(raw_fallback, "mutual-nda", current) == {
        "mndaTerm": {"kind": "expires", "years": 4},
    }


def test_normalize_generic_document_updates_whitelists_keys() -> None:
    raw = LlmChatResult(
        assistant_message="Updated CSA.",
        document_type="csa",
        field_updates=[
            LlmFieldUpdate(key="subscriptionPeriod", value=" 12 months "),
            LlmFieldUpdate(key="effectiveDate", value="2026-12-30"),
            LlmFieldUpdate(key="orderDate", value="invalid-date"),
            LlmFieldUpdate(key="hallucinatedKey", value="should-be-dropped"),
        ],
        party1=LlmPartyUpdates(company="CloudCo"),
        party2=LlmPartyUpdates(company="Buyer Inc"),
    )

    updates = normalize_document_updates(raw, "csa", DocumentValuesPayload())
    assert updates == {
        "fields": {"subscriptionPeriod": "12 months", "effectiveDate": "2026-12-30"},
        "party1": {"company": "CloudCo"},
        "party2": {"company": "Buyer Inc"},
    }


def test_build_llm_messages_handles_unselected_and_active_documents() -> None:
    unselected = build_llm_messages(
        [ChatMessage(role="user", content="I need an agreement.")],
        None,
        DocumentValuesPayload(),
        today=date(2026, 12, 24),
    )
    assert "NONE selected yet" in unselected[0]["content"]
    assert "software-license:" in unselected[0]["content"]

    csa_messages = build_llm_messages(
        [ChatMessage(role="user", content="Set cap to 12 months fees.")],
        "csa",
        DocumentValuesPayload(fields={"governingLaw": "Delaware", "badKey": "ignored"}),
        today=date(2026, 12, 24),
    )
    assert "Active document: csa" in csa_messages[0]["content"]
    assert "<current_values>" in csa_messages[0]["content"]
    assert '"governingLaw": "Delaware"' in csa_messages[0]["content"]
    assert "badKey" not in csa_messages[0]["content"]


def test_post_chat_requires_authentication(client: TestClient) -> None:
    response = client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
    )
    assert response.status_code == 401


def test_post_chat_selects_document_from_unselected_state(
    auth_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, Any] = {}

    def fake_completion(**kwargs: Any) -> Any:
        captured.update(kwargs)
        party1 = _empty_party()
        party1["company"] = "CloudCo"
        return _fake_completion_response(
            _llm_payload(
                assistant_message="Started a Cloud Service Agreement for CloudCo.",
                document_type="csa",
                field_updates=[{"key": "governingLaw", "value": "Delaware"}],
                party1=party1,
            )
        )

    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setattr(chat_module, "completion", fake_completion)

    response = auth_client.post(
        "/api/chat",
        json={
            "document_type": None,
            "messages": [{"role": "user", "content": "I need a SaaS CSA for CloudCo in Delaware."}],
            "current_values": {},
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["document_type"] == "csa"
    assert body["suggested_document_type"] is None
    assert body["updates"] == {
        "fields": {"governingLaw": "Delaware"},
        "party1": {"company": "CloudCo"},
    }
    assert captured["model"] == MODEL
    assert captured["extra_body"] == EXTRA_BODY
    assert captured["reasoning_effort"] == "low"
    assert captured["response_format"] is LlmChatResult
    assert captured["timeout"] == LLM_TIMEOUT_SECONDS


def test_post_chat_suggests_closest_template_for_unsupported_document(
    auth_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response(
            _llm_payload(
                assistant_message=(
                    "We cannot generate a freelance employment contract, but our "
                    "Professional Services Agreement (PSA) is the closest match."
                ),
                document_type=None,
                suggested_document_type="psa",
            )
        ),
    )

    response = auth_client.post(
        "/api/chat",
        json={
            "document_type": None,
            "messages": [{"role": "user", "content": "Draft an employment agreement."}],
            "current_values": {},
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["document_type"] is None
    assert body["suggested_document_type"] == "psa"
    assert body["updates"] == {}
    assert "Professional Services Agreement" in body["assistant_message"]


def test_post_chat_handles_empty_assistant_message(
    auth_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response(
            _llm_payload(
                assistant_message="   ",
                document_type="mutual-nda",
                field_updates=[{"key": "governingLaw", "value": "Texas"}],
            )
        ),
    )
    with_updates = auth_client.post(
        "/api/chat",
        json={
            "document_type": "mutual-nda",
            "messages": [{"role": "user", "content": "Texas law"}],
            "current_values": {},
        },
    )
    assert with_updates.status_code == 200
    assert with_updates.json()["assistant_message"] == FALLBACK_UPDATE_REPLY

    monkeypatch.setattr(
        chat_module,
        "completion",
        lambda **_: _fake_completion_response(
            _llm_payload(assistant_message="  ", document_type="mutual-nda")
        ),
    )
    without_updates = auth_client.post(
        "/api/chat",
        json={
            "document_type": "mutual-nda",
            "messages": [{"role": "user", "content": "Hi"}],
            "current_values": {},
        },
    )
    assert without_updates.status_code == 502


def test_post_chat_returns_503_when_api_key_missing(
    auth_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    response = auth_client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
    )
    assert response.status_code == 503


def test_post_chat_returns_502_on_upstream_error_or_malformed_json(
    auth_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    def failing_completion(**_: Any) -> Any:
        raise RuntimeError("Upstream down")

    monkeypatch.setattr(chat_module, "completion", failing_completion)
    assert (
        auth_client.post(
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
        auth_client.post(
            "/api/chat",
            json={"messages": [{"role": "user", "content": "Hello"}], "current_values": {}},
        ).status_code
        == 502
    )


def test_post_chat_returns_422_on_empty_messages_or_invalid_doc_type(
    auth_client: TestClient,
) -> None:
    assert (
        auth_client.post("/api/chat", json={"messages": [], "current_values": {}}).status_code == 422
    )
    assert (
        auth_client.post(
            "/api/chat",
            json={
                "document_type": "not-a-real-doc",
                "messages": [{"role": "user", "content": "Hi"}],
                "current_values": {},
            },
        ).status_code
        == 422
    )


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
    assert len(DOCUMENT_REGISTRY) == 11
