"""Application configuration (env + optional config.yaml)."""
from pathlib import Path

import yaml
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.vision.registry import VisionConfig

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = Path(__file__).resolve().parents[1]


class AppConfig(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    db_url: str = "sqlite://"
    samples_dir: Path = REPO_ROOT / "samples"
    calib_path: Path | None = None  # defaults to samples_dir/stack_calib.json
    vision: VisionConfig = Field(default_factory=VisionConfig)
    demo_panel: bool = False
    basic_auth_user: str | None = None
    basic_auth_pass: str | None = None
    static_dir: Path | None = None
    cors_origins: str = ""  # comma-separated origins allowed to call the API from another host (e.g. Amplify)
    start_loops: bool = True

    @model_validator(mode="after")
    def _default_calib(self):
        if self.calib_path is None:
            # bypass __setattr__ so calib_path does not count as explicitly set
            self.__dict__["calib_path"] = self.samples_dir / "stack_calib.json"
        return self


def load_config(path: Path | None = None) -> AppConfig:
    """Precedence: environment > config.yaml > defaults."""
    path = path or BACKEND_ROOT / "config.yaml"
    data = (yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else None) or {}
    env = AppConfig()  # reads env; fields_set holds only what the env actually provided
    data.update({name: getattr(env, name) for name in env.model_fields_set})
    return AppConfig(**data)
