import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import create_app
from tests.api.conftest import make_config


def test_ws_hello_and_furnace(client, rt):
    with client.websocket_connect("/ws") as ws:
        assert ws.receive_json() == {"type": "hello", "data": {"hand": False, "speed": 1.0}}
        rt.tick(1)
        msg = ws.receive_json()
        assert msg["type"] == "furnace" and msg["data"]["status"] == "idle"
    assert len(rt.hub) == 0


def test_ws_vision_and_alarm(client, rt):
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        client.post("/api/demo/scenario", json={"name": "hand_in_chamber"})
        client.post("/api/vision/run", json={"mode": "detection"})
        types = [ws.receive_json()["type"] for _ in range(3)]
        assert types == ["scenario", "alarm", "vision"]


def test_ws_auth():
    c = TestClient(create_app(make_config(basic_auth_user="u", basic_auth_pass="p")))
    with pytest.raises(WebSocketDisconnect):
        with c.websocket_connect("/ws"):
            pass
    import base64
    tok = base64.b64encode(b"u:p").decode()
    with c.websocket_connect(f"/ws?auth={tok}") as ws:
        assert ws.receive_json()["type"] == "hello"
    with c.websocket_connect("/ws", auth=("u", "p")) as ws:
        assert ws.receive_json()["type"] == "hello"
