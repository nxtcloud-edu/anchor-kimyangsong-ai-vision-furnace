import json
from typing import Literal

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError

from app.api.deps import get_rt
from app.runtime import Runtime
from app.store.settings import DeviceSettings

router = APIRouter(tags=["settings"])


class SafeModePatch(BaseModel):
    enabled: bool | None = None
    wait_min: int | None = None


class SettingsPatch(BaseModel):
    """Partial update. Ranges are enforced by DeviceSettings after merging (422)."""

    idle_temp_c: int | None = None
    night_hold_c: int | None = None
    tray_limit_c: int | None = None
    temp_offset_c: int | None = None
    safe_mode: SafeModePatch | None = None
    language: Literal["ko", "en", "zh", "vi", "ru"] | None = None
    volume: int | None = None
    voice_guide: bool | None = None
    voice_command: bool | None = None
    wifi_enabled: bool | None = None
    device_alias: str | None = None
    install_location: str | None = None


@router.get("/settings")
async def get_settings(rt: Runtime = Depends(get_rt)) -> DeviceSettings:
    return rt.settings.get()


@router.patch("/settings", responses={422: {"description": "범위를 벗어난 값"}})
async def patch_settings(patch: SettingsPatch, rt: Runtime = Depends(get_rt)) -> DeviceSettings:
    rt.touch()
    try:
        new = rt.settings.update(patch.model_dump(exclude_unset=True))
    except ValidationError as exc:
        return JSONResponse(status_code=422, content={"detail": json.loads(exc.json(include_url=False))})
    rt.apply_settings()
    return new
