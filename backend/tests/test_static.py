"""Tests for static frontend serving and API fallback behavior."""

from fastapi.testclient import TestClient


def test_root_serves_static_html(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Prelegal" in response.text


def test_unknown_api_route_returns_json_404(client: TestClient) -> None:
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_wrong_api_method_returns_json_405(client: TestClient) -> None:
    response = client.post("/api/health")
    assert response.status_code == 405
    assert response.json() == {"detail": "Method Not Allowed"}
