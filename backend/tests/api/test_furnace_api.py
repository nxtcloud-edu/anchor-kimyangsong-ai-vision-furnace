import pytest


def test_start_and_state(client, rt):
    assert client.post("/api/furnace/start", json={"schedule_id": 1}).status_code == 200
    rt.tick(1.0)
    assert client.get("/api/furnace/state").json()["status"] == "running"


def test_start_returns_notice_without_stack_check(client):
    body = client.post("/api/furnace/start", json={"schedule_id": 1}).json()
    assert body["state"]["status"] == "running"
    assert body["notice"] == "적층 높이를 아직 확인하지 않았습니다"


def test_start_unknown_schedule_404(client):
    assert client.post("/api/furnace/start", json={"schedule_id": 999}).status_code == 404


def test_start_twice_409(client):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    assert client.post("/api/furnace/start", json={"schedule_id": 1}).status_code == 409


def test_start_blocked_by_stack(client, demo_on):
    client.post("/api/demo/scenario", json={"name": "stack_too_tall"})
    client.post("/api/vision/run", json={"mode": "stack_height"})
    r = client.post("/api/furnace/start", json={"schedule_id": 1})
    assert r.status_code == 409 and r.json()["detail"] == "위험선을 넘었습니다 — 적층을 낮추세요"


def test_lift_blocked_by_hand(client, rt):
    rt.vision.hand_alert = True
    r = client.post("/api/furnace/lift", json={"action": "up"})
    assert r.status_code == 409
    assert r.json()["detail"] == "손이 감지되어 리프트를 움직일 수 없습니다"


def test_lift_down_and_pause_resume_stop(client, rt):
    assert client.post("/api/furnace/lift", json={"action": "down"}).status_code == 200
    client.post("/api/furnace/start", json={"schedule_id": 1})
    assert client.post("/api/furnace/pause").json()["status"] == "paused"
    assert client.post("/api/furnace/resume").json()["status"] == "running"
    assert client.post("/api/furnace/stop").json()["status"] == "stopped"


def test_special_modes_and_busy(client):
    assert client.post("/api/furnace/cleaning/start").json()["status"] == "cleaning"
    assert client.post("/api/furnace/night/start").status_code == 409
    client.post("/api/furnace/stop")
    assert client.post("/api/furnace/night/start").json()["status"] == "night"
    client.post("/api/furnace/stop")
    assert client.post("/api/furnace/vacuum/start").json()["status"] == "vacuum_test"


def test_safe_mode_lowers_lift(client, rt, fake_now):
    client.patch("/api/settings", json={"safe_mode": {"enabled": True, "wait_min": 5}})
    fake_now.advance(5 * 60)
    rt.tick(1)
    rt.tick(3)
    assert client.get("/api/furnace/state").json()["lift"] == "down"


def test_safe_mode_not_before_wait(client, rt, fake_now):
    client.patch("/api/settings", json={"safe_mode": {"enabled": True, "wait_min": 5}})
    fake_now.advance(60)
    rt.tick(1)
    rt.tick(3)
    assert client.get("/api/furnace/state").json()["lift"] == "up"
