import pytest
from fastapi.testclient import TestClient

from app.config import AppConfig, load_config
from app.main import create_app
from tests.api.conftest import make_config


def test_demo_hidden_without_flag(client_no_demo):
    assert client_no_demo.get("/api/demo/scenarios").status_code == 404
    assert client_no_demo.post("/api/demo/speed", json={"factor": 10}).status_code == 404


def test_demo_endpoints(client, rt):
    assert "stack_too_tall" in client.get("/api/demo/scenarios").json()
    assert client.post("/api/demo/scenario", json={"name": "nope"}).status_code == 404
    assert client.post("/api/demo/speed", json={"factor": 60}).json() == {"speed": 60}
    assert rt.speed == 60
    assert client.post("/api/demo/speed", json={"factor": 7}).status_code == 422
    client.post("/api/furnace/start", json={"schedule_id": 1})
    assert client.post("/api/demo/skip-stage").status_code == 200


def test_basic_auth(client_auth):
    assert client_auth.get("/api/health").status_code == 401
    assert client_auth.get("/api/health", auth=("u", "p")).status_code == 200
    assert client_auth.get("/api/health", auth=("u", "x")).status_code == 401


def test_env_flags(monkeypatch):
    monkeypatch.setenv("DEMO_PANEL", "1")
    monkeypatch.setenv("BASIC_AUTH_USER", "a")
    monkeypatch.setenv("BASIC_AUTH_PASS", "b")
    cfg = load_config()
    assert cfg.demo_panel and cfg.basic_auth_user == "a" and cfg.basic_auth_pass == "b"
    assert AppConfig().demo_panel is True


def test_static_spa(tmp_path):
    (tmp_path / "index.html").write_text("<html>spa</html>")
    (tmp_path / "a.js").write_text("x")
    c = TestClient(create_app(make_config(static_dir=tmp_path)))
    assert c.get("/a.js").text == "x"
    assert c.get("/some/route").text == "<html>spa</html>"
    assert c.get("/api/nothing").status_code == 404
    assert c.get("/api/health").json() == {"status": "ok"}
    assert c.get("/../etc/passwd").text == "<html>spa</html>"


def test_ws_schema(client):
    assert client.get("/api/ws-schema").json()["type"] == "hello"
    paths = client.get("/openapi.json").json()["components"]["schemas"]
    for name in ("FurnaceState", "VisionEvent", "DeviceSettings", "Schedule", "FurnaceMsg", "AlarmMsg"):
        assert name in paths


def test_empty_basic_auth_env_means_disabled():
    c = TestClient(create_app(make_config(basic_auth_user="", basic_auth_pass="")))
    assert c.get("/api/health").status_code == 200
