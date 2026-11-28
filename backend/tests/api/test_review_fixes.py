import importlib
import shutil
from pathlib import Path

from fastapi import FastAPI

from app.config import AppConfig, load_config

SAMPLES = Path(__file__).resolve().parents[3] / "samples"


def _copy_samples(tmp_path):
    dst = tmp_path / "samples"
    shutil.copytree(SAMPLES, dst)
    return dst


def test_calib_follows_samples_dir(tmp_path):
    cfg = AppConfig(samples_dir=tmp_path)
    assert cfg.calib_path == tmp_path / "stack_calib.json"
    explicit = AppConfig(samples_dir=tmp_path, calib_path=tmp_path / "x.json")
    assert explicit.calib_path == tmp_path / "x.json"


def test_env_beats_yaml_for_paths(tmp_path, monkeypatch):
    dst = _copy_samples(tmp_path)
    yaml_path = tmp_path / "c.yaml"
    yaml_path.write_text("db_url: sqlite:///./yaml.db\nsamples_dir: /nope\nstatic_dir: /nope\n")
    monkeypatch.setenv("SAMPLES_DIR", str(dst))
    monkeypatch.setenv("DB_URL", "sqlite://")
    monkeypatch.setenv("STATIC_DIR", str(tmp_path))
    cfg = load_config(yaml_path)
    assert cfg.samples_dir == dst and cfg.calib_path == dst / "stack_calib.json"
    assert cfg.db_url == "sqlite://" and cfg.static_dir == tmp_path
    monkeypatch.setenv("CALIB_PATH", str(tmp_path / "other.json"))
    assert load_config(yaml_path).calib_path == tmp_path / "other.json"


def test_yaml_used_when_no_env(tmp_path, monkeypatch):
    for k in ("SAMPLES_DIR", "CALIB_PATH", "DB_URL", "STATIC_DIR"):
        monkeypatch.delenv(k, raising=False)
    yaml_path = tmp_path / "c.yaml"
    yaml_path.write_text(f"samples_dir: {tmp_path}\n")
    assert load_config(yaml_path).calib_path == tmp_path / "stack_calib.json"


def test_main_app_is_lazy(tmp_path, monkeypatch):
    dst = _copy_samples(tmp_path)
    monkeypatch.setenv("SAMPLES_DIR", str(dst))
    monkeypatch.setenv("DB_URL", "sqlite://")
    main = importlib.import_module("app.main")
    monkeypatch.setattr(main, "_app", None, raising=False)
    assert "app" not in vars(main)
    assert isinstance(main.app, FastAPI)
    assert main.app is main.app


def test_rescan_and_update_check_touch(client, rt, fake_now):
    for path in ("/api/system/networks/rescan", "/api/system/update/check"):
        fake_now.advance(100)
        before = rt._last_touch
        client.post(path)
        assert rt._last_touch > before


def test_settings_patch_typed_in_openapi(client):
    schemas = client.get("/openapi.json").json()["components"]["schemas"]
    body = client.get("/openapi.json").json()["paths"]["/api/settings"]["patch"]["requestBody"]
    assert "SettingsPatch" in str(body)
    assert "SafeModePatch" in schemas
    assert "volume" in schemas["SettingsPatch"]["properties"]
    assert not schemas["SettingsPatch"].get("required")


def test_settings_patch_semantics(client):
    assert client.patch("/api/settings", json={"safe_mode": {"wait_min": 1}}).status_code == 422
    assert client.patch("/api/settings", json={"volume": "loud"}).status_code == 422
    r = client.patch("/api/settings", json={"safe_mode": {"enabled": True}})
    assert r.json()["safe_mode"] == {"enabled": True, "wait_min": 30}


def test_tick_uses_measured_elapsed(client, rt, fake_now):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    fake_now.advance(2.5)
    rt.tick_elapsed()
    assert client.get("/api/furnace/state").json()["elapsed_s"] == 2.5
    rt.tick_elapsed()
    assert client.get("/api/furnace/state").json()["elapsed_s"] == 2.5
