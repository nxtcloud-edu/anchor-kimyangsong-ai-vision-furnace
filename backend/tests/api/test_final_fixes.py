"""Final whole-branch review fixes: API-level behaviour."""
import re

from fastapi.testclient import TestClient

from app.config import load_config
from app.main import create_app

HANGUL = re.compile(r"[가-힣]")


def test_schedule_start_during_night_is_refused_in_korean(client):
    assert client.post("/api/furnace/night/start").json()["status"] == "night"
    r = client.post("/api/furnace/start", json={"schedule_id": 1})
    assert r.status_code == 409
    assert r.json()["detail"] == "나이트모드 실행 중입니다 — 정지 후 시작하세요"
    assert client.post("/api/furnace/stop").json()["status"] == "idle"
    assert client.post("/api/furnace/start", json={"schedule_id": 1}).status_code == 200


def test_special_start_while_busy_has_korean_detail(client):
    client.post("/api/furnace/cleaning/start")
    for path in ("night", "vacuum", "cleaning"):
        r = client.post(f"/api/furnace/{path}/start")
        assert r.status_code == 409
        assert r.json()["detail"] == "가마청소 실행 중입니다 — 정지 후 시작하세요"
    client.post("/api/furnace/stop")
    client.post("/api/furnace/start", json={"schedule_id": 1})
    r = client.post("/api/furnace/vacuum/start")
    assert r.status_code == 409 and r.json()["detail"] == "이미 실행 중인 스케줄이 있습니다"


def test_start_bypassing_interlock_still_korean(client, rt):
    """Even if the simulator itself refuses (interlock skipped), the detail is Korean."""
    rt.sim.start_vacuum_test()
    from app.furnace.simulator import FurnaceBusyError
    try:
        rt.sim.start_night(150)
    except FurnaceBusyError as exc:
        assert str(exc) == "진공 테스트 실행 중입니다 — 정지 후 시작하세요"
    else:
        raise AssertionError("expected FurnaceBusyError")


def test_demo_errors_are_korean(client):
    r = client.post("/api/demo/scenario", json={"name": "nope"})
    assert r.status_code == 404 and HANGUL.search(r.json()["detail"])
    r = client.post("/api/demo/speed", json={"factor": 7})
    assert r.status_code == 422 and HANGUL.search(r.json()["detail"])


def test_scenario_switch_broadcasts_scenario_message(client):
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        client.post("/api/demo/scenario", json={"name": "hand_in_chamber"})
        assert ws.receive_json() == {"type": "scenario", "data": {"name": "hand_in_chamber"}}


def test_ws_schema_includes_scenario_message(client):
    schemas = client.get("/openapi.json").json()["components"]["schemas"]
    assert "ScenarioMsg" in schemas


async def test_hand_alert_stops_moving_lift(rt):
    rt.sim.lift("down")
    assert rt.sim.state.lift == "moving_down"
    rt.demo.set_scenario("hand_in_chamber")
    await rt.vision.hand_watch_once()
    assert rt.vision.hand_alert is True
    assert rt.sim.state.lift not in ("moving_up", "moving_down")


async def test_hand_alert_leaves_resting_lift_alone(rt):
    rt.demo.set_scenario("hand_in_chamber")
    await rt.vision.hand_watch_once()
    assert rt.sim.state.lift == "up"


def test_python_model_swap_through_load_config(tmp_path, monkeypatch):
    """config.yaml `python:` detector → POST /api/vision/run → WS vision + hand alarm."""
    for name in ("DB_URL", "VISION", "DEMO_PANEL", "START_LOOPS"):
        monkeypatch.delenv(name, raising=False)
    cfg_file = tmp_path / "config.yaml"
    cfg_file.write_text(
        "db_url: 'sqlite://'\n"
        "start_loops: false\n"
        "vision:\n"
        "  detector: 'python:tests.vision.dummy:DummyHandDetector'\n"
        "  options:\n"
        "    detector: {label: swapped}\n"
        "    quality: {latency_s: [0, 0], jitter: 0}\n"
        "    stack_height: {latency_s: [0, 0], jitter: 0}\n",
        encoding="utf-8",
    )
    cfg = load_config(cfg_file)
    client = TestClient(create_app(cfg))
    assert client.get("/api/vision/models").json()["detector"] == {"name": "dummy-hand", "version": "swapped"}
    with client.websocket_connect("/ws") as ws:
        assert ws.receive_json()["data"]["hand"] is False
        ev = client.post("/api/vision/run", json={"mode": "detection"}).json()
        assert ev["error"] is None and ev["judgement"]["hand_alert"] is True
        assert ev["result"]["model"]["name"] == "dummy-hand"
        msgs = [ws.receive_json(), ws.receive_json()]
    assert msgs[0] == {"type": "alarm", "data": {"hand": True}}
    assert msgs[1]["type"] == "vision" and msgs[1]["data"]["judgement"]["title"] == "경보 — 손 감지"


def test_vision_env_json_overrides_config(tmp_path, monkeypatch):
    """The `VISION` env var (JSON) swaps models without touching config.yaml (documented for Docker)."""
    cfg_file = tmp_path / "config.yaml"
    cfg_file.write_text("vision:\n  detector: mock\n", encoding="utf-8")
    monkeypatch.setenv(
        "VISION",
        '{"detector": "http:http://model-server:9000",'
        ' "options": {"detector": {"name": "aivex-yolo", "version": "1.2"}}}',
    )
    cfg = load_config(cfg_file)
    assert cfg.vision.detector == "http:http://model-server:9000"
    rt = create_app(cfg.model_copy(update={"db_url": "sqlite://", "start_loops": False})).state.runtime
    assert rt.vision.models.detector.info.name == "aivex-yolo"
    assert rt.vision.models.detector.info.version == "1.2"
