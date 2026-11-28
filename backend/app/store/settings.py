"""Device settings model and repository."""

from typing import Literal

from pydantic import BaseModel, Field
from sqlmodel import Session

from app.store.db import SettingsRow


class SafeMode(BaseModel):
    enabled: bool = False
    wait_min: int = Field(default=30, ge=5, le=720)


class DeviceSettings(BaseModel):
    idle_temp_c: int = Field(default=300, ge=300, le=600)
    night_hold_c: int = Field(default=100, ge=100, le=300)
    tray_limit_c: int = Field(default=400, ge=250, le=500)
    temp_offset_c: int = Field(default=0, ge=-100, le=100)
    safe_mode: SafeMode = Field(default_factory=SafeMode)
    language: Literal["ko", "en", "zh", "vi", "ru"] = "ko"
    volume: int = Field(default=66, ge=0, le=100)
    voice_guide: bool = True
    voice_command: bool = False
    wifi_enabled: bool = True
    device_alias: str = ""
    install_location: str = ""


def _merge(base: dict, patch: dict) -> dict:
    out = dict(base)
    for k, v in patch.items():
        out[k] = _merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


class SettingsRepo:
    def __init__(self, engine):
        self.engine = engine

    def get(self) -> DeviceSettings:
        with Session(self.engine) as session:
            row = session.get(SettingsRow, 1)
            return DeviceSettings.model_validate_json(row.data_json) if row else DeviceSettings()

    def update(self, patch: dict) -> DeviceSettings:
        merged = _merge(self.get().model_dump(), patch)
        new = DeviceSettings.model_validate(merged)
        with Session(self.engine) as session:
            row = session.get(SettingsRow, 1) or SettingsRow(id=1, data_json="")
            row.data_json = new.model_dump_json()
            session.add(row)
            session.commit()
        return new
