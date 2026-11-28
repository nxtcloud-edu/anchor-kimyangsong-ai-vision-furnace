def test_device(client):
    d = client.get("/api/system/device").json()
    assert d["model"] == "AIVEX" and d["serial"] == "AVX-2026-0001"
    assert d["versions"]["software"] == "2.2.0"
    assert d["system_version"] == "Raspberry Pi OS 12 (bookworm) (STM 2.36) (H/W 1.2)"


def test_networks(client):
    nets = client.get("/api/system/networks").json()
    assert [n["ssid"] for n in nets] == ["HAEWOO-OFFICE", "HAEWOO-GUEST", "DentalLab_2G", "Free_WiFi"]
    assert nets[0]["connected"] and nets[0]["band"] == "5 GHz"
    nets = client.post("/api/system/networks/connect", json={"ssid": "Free_WiFi"}).json()
    assert [n["ssid"] for n in nets if n["connected"]] == ["Free_WiFi"]
    nets = client.post("/api/system/networks/disconnect").json()
    assert not any(n["connected"] for n in nets)
    assert client.post("/api/system/networks/connect", json={"ssid": "x"}).status_code == 404
    assert len(client.post("/api/system/networks/rescan").json()) == 4


def test_update_reset_register_camera(client):
    assert client.post("/api/system/update/check").json() == {"latest": True, "message": "최신 상태입니다"}
    client.patch("/api/settings", json={"volume": 10})
    assert client.post("/api/system/reset").json() == {"ok": True}
    assert client.get("/api/settings").json()["volume"] == 66
    r = client.post("/api/system/register", json={
        "email": "a@b.c", "password": "secret", "alias": "치과", "location": "서울"})
    assert r.json() == {"ok": True}
    s = client.get("/api/settings").json()
    assert s["device_alias"] == "치과" and "secret" not in str(s)
    assert client.post("/api/camera/reconnect").json() == {"ok": True}
