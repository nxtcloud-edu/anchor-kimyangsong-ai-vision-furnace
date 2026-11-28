def test_frame_jpeg(client):
    ev = client.post("/api/vision/run", json={"mode": "detection"}).json()
    r = client.get(f"/api/vision/frames/{ev['frame_id']}.jpg")
    assert r.headers["content-type"] == "image/jpeg"
    assert r.content[:2] == b"\xff\xd8"


def test_frame_missing_404(client):
    assert client.get("/api/vision/frames/nope.jpg").status_code == 404


def test_latest_calib_models(client):
    assert client.get("/api/vision/latest").json() == {}
    client.post("/api/vision/run", json={"mode": "detection"})
    assert "detection" in client.get("/api/vision/latest").json()
    assert "danger_line" in client.get("/api/vision/calib").json()
    models = client.get("/api/vision/models").json()
    assert set(models) == {"detector", "quality", "stack_height"}


def test_quality_without_target_reports_error(client):
    ev = client.post("/api/vision/run", json={"mode": "quality"}).json()
    assert ev["error"]
