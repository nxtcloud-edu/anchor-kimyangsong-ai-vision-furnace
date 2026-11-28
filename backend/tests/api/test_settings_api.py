import pytest


def test_settings_out_of_range(client):
    assert client.patch("/api/settings", json={"tray_limit_c": 600}).status_code == 422
    assert client.get("/api/settings").json()["tray_limit_c"] == 400


def test_patch_and_get(client):
    r = client.patch("/api/settings", json={"volume": 20, "safe_mode": {"wait_min": 60}})
    assert r.json()["volume"] == 20 and r.json()["safe_mode"]["wait_min"] == 60
    assert client.get("/api/settings").json()["volume"] == 20


def test_offset_reflects_in_state(client, rt):
    client.patch("/api/settings", json={"temp_offset_c": 10})
    rt.tick(0)
    assert client.get("/api/furnace/state").json()["temp_c"] == pytest.approx(35, abs=2)


def test_idle_temp_applied_to_sim(client, rt):
    client.patch("/api/settings", json={"idle_temp_c": 450})
    assert rt.sim._idle_temp == 450
