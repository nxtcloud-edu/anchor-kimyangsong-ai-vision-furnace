import json
from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app.api.deps import get_rt
from app.runtime import Runtime
from app.store.settings import DeviceSettings

router = APIRouter(tags=["settings"])


@router.get("/settings")
async def get_settings(rt: Runtime = Depends(get_rt)) -> DeviceSettings:
    return rt.settings.get()


@router.patch("/settings", responses={422: {"description": "범위를 벗어난 값"}})
async def patch_settings(patch: dict[str, Any], rt: Runtime = Depends(get_rt)) -> DeviceSettings:
    rt.touch()
    try:
        new = rt.settings.update(patch)
    except ValidationError as exc:
        return JSONResponse(status_code=422, content={"detail": json.loads(exc.json(include_url=False))})
    rt.apply_settings()
    return new
