def _sched(name="새 스케줄"):
    return {"name": name, "folder": "", "stages": [
        {"name": "승온", "kind": "heat", "target_c": 800, "rate_c_per_min": 10, "hold_min": 5}]}


def test_crud(client):
    n = len(client.get("/api/schedules").json())
    created = client.post("/api/schedules", json=_sched()).json()
    assert created["id"] and len(client.get("/api/schedules").json()) == n + 1
    assert client.get(f"/api/schedules/{created['id']}").json()["name"] == "새 스케줄"
    upd = client.put(f"/api/schedules/{created['id']}", json=_sched("바뀜")).json()
    assert upd["name"] == "바뀜"
    assert client.post(f"/api/schedules/{created['id']}/favorite", json={"favorite": True}).json()["favorite"]
    assert client.delete(f"/api/schedules/{created['id']}").status_code == 200
    assert client.get(f"/api/schedules/{created['id']}").status_code == 404


def test_missing_404(client):
    assert client.put("/api/schedules/999", json=_sched()).status_code == 404
    assert client.delete("/api/schedules/999").status_code == 404
    assert client.post("/api/schedules/999/favorite", json={"favorite": True}).status_code == 404


def test_cannot_delete_running_schedule(client):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    r = client.delete("/api/schedules/1")
    assert r.status_code == 409
    assert r.json()["detail"] == "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"


def test_cannot_edit_running_schedule(client):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    r = client.put("/api/schedules/1", json=_sched())
    assert r.status_code == 409
    assert r.json()["detail"] == "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"


def test_can_delete_after_stop(client):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    client.post("/api/furnace/stop")
    assert client.delete("/api/schedules/1").status_code == 200


def test_contenthub(client):
    data = client.get("/api/contenthub", params={"brand": "Kuraray"}).json()
    assert data["presets"] and all(p["brand"] == "Kuraray" for p in data["presets"])
    pid = data["presets"][0]["id"]
    assert client.post(f"/api/contenthub/{pid}/download").json()["folder"] == "콘텐츠허브"
    assert client.post("/api/contenthub/nope/download").status_code == 404


def test_usb_import(client):
    assert client.post("/api/system/usb-import").json()["name"] == "USB 가져온 스케줄"
