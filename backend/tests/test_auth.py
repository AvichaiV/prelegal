"""Tests for user authentication and ephemeral database reset."""

from dataclasses import replace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_signup_me_signout_and_signin_flow(client: TestClient) -> None:
    signup = client.post(
        "/api/auth/signup",
        json={"email": "Alice@Example.com", "password": "strongpassword123", "name": "Alice"},
    )
    assert signup.status_code == 201
    user = signup.json()
    assert user["email"] == "alice@example.com"
    assert user["name"] == "Alice"
    assert "password" not in user
    assert "prelegal_session" in signup.cookies

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    signout = client.post("/api/auth/signout")
    assert signout.status_code == 204
    assert client.get("/api/auth/me").status_code == 401

    signin = client.post(
        "/api/auth/signin",
        json={"email": "ALICE@example.com", "password": "strongpassword123"},
    )
    assert signin.status_code == 200
    assert signin.json()["id"] == user["id"]
    assert client.get("/api/auth/me").status_code == 200


def test_signup_duplicate_email_returns_409(client: TestClient) -> None:
    payload = {"email": "dup@example.com", "password": "strongpassword123", "name": "First"}
    assert client.post("/api/auth/signup", json=payload).status_code == 201

    duplicate = client.post(
        "/api/auth/signup",
        json={"email": "DUP@example.com", "password": "anotherpassword123", "name": "Second"},
    )
    assert duplicate.status_code == 409


def test_signup_validation_rejects_bad_email_and_short_password(client: TestClient) -> None:
    bad_email = client.post(
        "/api/auth/signup",
        json={"email": "not-an-email", "password": "strongpassword123"},
    )
    assert bad_email.status_code == 422

    short_pw = client.post(
        "/api/auth/signup",
        json={"email": "valid@example.com", "password": "short"},
    )
    assert short_pw.status_code == 422


def test_signin_invalid_credentials_returns_401(client: TestClient) -> None:
    client.post(
        "/api/auth/signup",
        json={"email": "bob@example.com", "password": "correctpassword"},
    )
    wrong_pw = client.post(
        "/api/auth/signin",
        json={"email": "bob@example.com", "password": "wrongpassword"},
    )
    assert wrong_pw.status_code == 401

    unknown_user = client.post(
        "/api/auth/signin",
        json={"email": "nobody@example.com", "password": "correctpassword"},
    )
    assert unknown_user.status_code == 401


def test_me_requires_valid_session(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code == 401

    client.cookies.set("prelegal_session", "forged-invalid-token")
    assert client.get("/api/auth/me").status_code == 401


def test_expired_session_is_rejected(settings: Settings) -> None:
    expired_settings = replace(settings, session_ttl_seconds=-10)
    app = create_app(expired_settings)
    with TestClient(app) as client:
        res = client.post(
            "/api/auth/signup",
            json={"email": "expired@example.com", "password": "strongpassword123"},
        )
        assert res.status_code == 201
        assert client.get("/api/auth/me").status_code == 401


def test_reset_db_on_start_recreates_database(settings: Settings) -> None:
    app1 = create_app(settings)
    with TestClient(app1) as client1:
        res = client1.post(
            "/api/auth/signup",
            json={"email": "ephemeral@example.com", "password": "strongpassword123"},
        )
        assert res.status_code == 201

    app2 = create_app(settings)
    with TestClient(app2) as client2:
        signin = client2.post(
            "/api/auth/signin",
            json={"email": "ephemeral@example.com", "password": "strongpassword123"},
        )
        assert signin.status_code == 401


def test_keep_db_on_start_preserves_users(settings: Settings) -> None:
    keep_settings = replace(settings, reset_db_on_start=False)
    app1 = create_app(keep_settings)
    with TestClient(app1) as client1:
        assert (
            client1.post(
                "/api/auth/signup",
                json={"email": "persist@example.com", "password": "strongpassword123"},
            ).status_code
            == 201
        )

    app2 = create_app(keep_settings)
    with TestClient(app2) as client2:
        signin = client2.post(
            "/api/auth/signin",
            json={"email": "persist@example.com", "password": "strongpassword123"},
        )
        assert signin.status_code == 200
