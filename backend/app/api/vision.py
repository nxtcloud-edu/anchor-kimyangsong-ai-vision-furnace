from typing import Literal

import cv2
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from app.api.deps import get_rt
from app.runtime import Runtime
from app.vision.calib import StackCalib
from app.vision.contracts import ModelInfo
from app.vision.service import VisionEvent

router = APIRouter(prefix="/vision", tags=["vision"])


class RunBody(BaseModel):
    mode: Literal["detection", "quality", "stack_height"]
    target_object_id: int | None = None


class ModelsInfo(BaseModel):
    detector: ModelInfo
    quality: ModelInfo
    stack_height: ModelInfo


@router.post("/run")
async def run(body: RunBody, rt: Runtime = Depends(get_rt)) -> VisionEvent:
    rt.touch()
    return await rt.vision.run(body.mode, body.target_object_id)


@router.get("/latest")
async def latest(rt: Runtime = Depends(get_rt)) -> dict[str, VisionEvent]:
    return rt.vision.latest


@router.get("/frames/{frame_id}.jpg", response_class=Response, responses={200: {"content": {"image/jpeg": {}}}})
async def frame(frame_id: str, rt: Runtime = Depends(get_rt)) -> Response:
    f = rt.camera.get_frame(frame_id)
    if f is None:
        raise HTTPException(404, "프레임을 찾을 수 없습니다")
    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(f.image, cv2.COLOR_RGB2BGR))
    if not ok:
        raise HTTPException(500, "프레임 인코딩 실패")
    return Response(content=buf.tobytes(), media_type="image/jpeg")


@router.get("/calib")
async def calib(rt: Runtime = Depends(get_rt)) -> StackCalib:
    return rt.vision.calib


@router.get("/models")
async def models(rt: Runtime = Depends(get_rt)) -> ModelsInfo:
    m = rt.vision.models
    return ModelsInfo(detector=m.detector.info, quality=m.quality.info, stack_height=m.stack_height.info)
