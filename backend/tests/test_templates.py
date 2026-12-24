"""Tests for catalog and template endpoints."""

from fastapi.testclient import TestClient


def test_catalog_returns_all_entries(client: TestClient) -> None:
    response = client.get("/api/catalog")
    assert response.status_code == 200

    entries = response.json()
    assert len(entries) == 12
    filenames = {entry["filename"] for entry in entries}
    assert "Mutual-NDA.md" in filenames
    assert "CSA.md" in filenames


def test_get_template_returns_mutual_nda(client: TestClient) -> None:
    response = client.get("/api/templates/Mutual-NDA.md")
    assert response.status_code == 200

    body = response.json()
    assert body["entry"]["filename"] == "Mutual-NDA.md"
    assert "Confidential Information" in body["content"]


def test_get_template_unknown_returns_404(client: TestClient) -> None:
    response = client.get("/api/templates/nonexistent.md")
    assert response.status_code == 404


def test_get_template_rejects_traversal_and_non_md(client: TestClient) -> None:
    assert client.get("/api/templates/..%2Fcatalog.json").status_code == 404
    assert client.get("/api/templates/LICENSE.txt").status_code == 404
