from fastapi.testclient import TestClient

from app.main import create_app
from tests.api.conftest import make_config

UI = "https://main.example.amplifyapp.com"


def test_cors_allows_configured_origin():
    client = TestClient(create_app(make_config(cors_origins=f"{UI}, https://other.example")))
    pre = client.options(
        "/api/settings",
        headers={"Origin": UI, "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "content-type"},
    )
    assert pre.status_code == 200
    assert pre.headers["access-control-allow-origin"] == UI
    assert client.get("/api/health", headers={"Origin": UI}).headers["access-control-allow-origin"] == UI


def test_cors_rejects_other_origins_and_is_off_by_default():
    client = TestClient(create_app(make_config(cors_origins=UI)))
    assert "access-control-allow-origin" not in client.get("/api/health", headers={"Origin": "https://evil.example"}).headers
    plain = TestClient(create_app(make_config()))
    assert "access-control-allow-origin" not in plain.get("/api/health", headers={"Origin": UI}).headers
