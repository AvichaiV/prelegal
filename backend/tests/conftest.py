"""Shared pytest fixtures for Prelegal backend tests."""

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture()
def settings(tmp_path: Path) -> Settings:
    """Return isolated Settings pointing to a temporary SQLite DB and static dir."""
    static_dir = tmp_path / "static"
    static_dir.mkdir()
    (static_dir / "index.html").write_text("<!doctype html><html><body>Prelegal</body></html>", encoding="utf-8")
    return Settings(
        repo_root=REPO_ROOT,
        database_path=tmp_path / "test.db",
        static_dir=static_dir,
        reset_db_on_start=True,
    )


@pytest.fixture()
def client(settings: Settings) -> Generator[TestClient, None, None]:
    """Yield a FastAPI TestClient with lifespan hooks executed."""
    app = create_app(settings)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def auth_client(client: TestClient) -> TestClient:
    """Return a TestClient signed in as a default test user."""
    res = client.post(
        "/api/auth/signup",
        json={"email": "tester@example.com", "password": "strongpassword123", "name": "Tester"},
    )
    assert res.status_code == 201
    return client
