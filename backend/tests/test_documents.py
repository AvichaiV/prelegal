"""Tests for user-scoped saved documents CRUD and multi-user isolation."""

from dataclasses import replace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_documents_require_authentication(client: TestClient) -> None:
    assert client.get("/api/documents").status_code == 401
    assert (
        client.post(
            "/api/documents",
            json={"document_type": "mutual-nda", "title": "My NDA", "values": {}, "messages": []},
        ).status_code
        == 401
    )
    assert client.get("/api/documents/1").status_code == 401
    assert (
        client.put(
            "/api/documents/1",
            json={"document_type": "mutual-nda", "title": "My NDA", "values": {}, "messages": []},
        ).status_code
        == 401
    )
    assert client.delete("/api/documents/1").status_code == 401


def test_documents_crud_lifecycle(auth_client: TestClient) -> None:
    assert auth_client.get("/api/documents").json() == []

    created = auth_client.post(
        "/api/documents",
        json={
            "document_type": "csa",
            "title": "  CloudCo CSA  ",
            "values": {
                "fields": {"governingLaw": "Delaware", "subscriptionPeriod": "12 months"},
                "party1": {"company": "CloudCo"},
                "party2": {"company": "Buyer Inc"},
            },
            "messages": [
                {"role": "user", "content": "Draft a CSA for CloudCo"},
                {"role": "assistant", "content": "Started your CSA."},
            ],
        },
    )
    assert created.status_code == 201
    doc = created.json()
    doc_id = doc["id"]
    assert doc["title"] == "CloudCo CSA"
    assert doc["document_type"] == "csa"
    assert doc["values"]["fields"]["governingLaw"] == "Delaware"
    assert len(doc["messages"]) == 2

    listing = auth_client.get("/api/documents")
    assert listing.status_code == 200
    items = listing.json()
    assert len(items) == 1
    assert items[0]["id"] == doc_id
    assert items[0]["title"] == "CloudCo CSA"
    assert "values" not in items[0]

    fetched = auth_client.get(f"/api/documents/{doc_id}")
    assert fetched.status_code == 200
    assert fetched.json()["values"]["party1"]["company"] == "CloudCo"

    updated = auth_client.put(
        f"/api/documents/{doc_id}",
        json={
            "document_type": "csa",
            "title": "CloudCo CSA v2",
            "values": {
                "fields": {"governingLaw": "California"},
                "party1": {"company": "CloudCo"},
                "party2": {"company": "Buyer Inc"},
            },
            "messages": [{"role": "user", "content": "Switch to California law"}],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "CloudCo CSA v2"
    assert updated.json()["values"]["fields"]["governingLaw"] == "California"

    deleted = auth_client.delete(f"/api/documents/{doc_id}")
    assert deleted.status_code == 204
    assert auth_client.get(f"/api/documents/{doc_id}").status_code == 404
    assert auth_client.delete(f"/api/documents/{doc_id}").status_code == 404
    assert auth_client.get("/api/documents").json() == []


def test_documents_reject_blank_title_and_invalid_type(auth_client: TestClient) -> None:
    blank = auth_client.post(
        "/api/documents",
        json={"document_type": "mutual-nda", "title": "   ", "values": {}, "messages": []},
    )
    assert blank.status_code == 422

    bad_type = auth_client.post(
        "/api/documents",
        json={"document_type": "unknown-doc", "title": "Test", "values": {}, "messages": []},
    )
    assert bad_type.status_code == 422


def test_documents_strict_multi_user_isolation(settings: Settings) -> None:
    app = create_app(replace(settings, reset_db_on_start=False))
    with TestClient(app) as client_a, TestClient(app) as client_b:
        assert (
            client_a.post(
                "/api/auth/signup",
                json={"email": "alice@example.com", "password": "strongpassword123", "name": "Alice"},
            ).status_code
            == 201
        )
        assert (
            client_b.post(
                "/api/auth/signup",
                json={"email": "bob@example.com", "password": "strongpassword123", "name": "Bob"},
            ).status_code
            == 201
        )

        doc_a = client_a.post(
            "/api/documents",
            json={
                "document_type": "mutual-nda",
                "title": "Alice Confidential NDA",
                "values": {"governingLaw": "Delaware"},
                "messages": [],
            },
        )
        assert doc_a.status_code == 201
        doc_a_id = doc_a.json()["id"]

        # Bob cannot see, read, update, or delete Alice's document
        assert client_b.get("/api/documents").json() == []
        assert client_b.get(f"/api/documents/{doc_a_id}").status_code == 404
        assert (
            client_b.put(
                f"/api/documents/{doc_a_id}",
                json={
                    "document_type": "mutual-nda",
                    "title": "Hijacked",
                    "values": {},
                    "messages": [],
                },
            ).status_code
            == 404
        )
        assert client_b.delete(f"/api/documents/{doc_a_id}").status_code == 404

        # Alice's document remains intact
        fetched = client_a.get(f"/api/documents/{doc_a_id}")
        assert fetched.status_code == 200
        assert fetched.json()["title"] == "Alice Confidential NDA"
