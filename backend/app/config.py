"""Application configuration (env + optional config.yaml)."""
from pathlib import Path

import yaml
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.vision.registry import VisionConfig

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = Path(__file__).resolve().parents[1]


class AppConfig(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    db_url: str = "sqlite://"
    samples_dir: Path = REPO_ROOT / "samples"
    calib_path: Path = REPO_ROOT / "samples" / "stack_calib.json"
    vision: VisionConfig = Field(default_factory=VisionConfig)
    demo_panel: bool = False
    basic_auth_user: str | None = None
    basic_auth_pass: str | None = None
    static_dir: Path | None = None
    start_loops: bool = True


def load_config(path: Path | None = None) -> AppConfig:
    """Env vars win over config.yaml values."""
    path = path or BACKEND_ROOT / "config.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else {}
    base = AppConfig(**(data or {}))
    # init kwargs outrank env in pydantic-settings; re-apply env for the gated flags.
    env = AppConfig()
    for name in ("demo_panel", "basic_auth_user", "basic_auth_pass", "static_dir", "db_url"):
        if name in env.model_fields_set:
            setattr(base, name, getattr(env, name))
    return base
