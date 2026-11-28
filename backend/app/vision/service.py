import asyncio
import contextlib
import logging
import time
from collections.abc import Awaitable, Callable
from typing import Literal

from pydantic import BaseModel, ValidationError

from app.camera.frame import Frame, crop
from app.camera.manager import CameraManager
from app.vision.adapters.http import ModelResponseError
from app.vision.calib import StackCalib
from app.vision.contracts import (
    DetectionResult,
    QualityResult,
    StackHeightResult,
    VisionResult,
    out_of_frame_issues,
)
from app.vision.domain import (
    DetectionSummary,
    QualityVerdict,
    StackJudgement,
    judge_quality,
    judge_stack,
    summarize_detection,
)
from app.vision.registry import VisionModels

log = logging.getLogger(__name__)

Mode = Literal["detection", "quality", "stack_height"]
MODEL_ERROR = "모델 응답 오류"
TARGET_MISSING = "대상을 찾을 수 없습니다"


class VisionEvent(BaseModel):
    mode: Mode
    result: VisionResult | None = None
    judgement: DetectionSummary | QualityVerdict | StackJudgement | None = None
    error: str | None = None
    frame_id: str


class VisionService:
    def __init__(
        self,
        models: VisionModels,
        camera: CameraManager,
        calib: StackCalib,
        broadcast: Callable[[dict], Awaitable[None]],
        hand_interval_s: float = 1.0,
    ):
        self.models = models
        self.camera = camera
        self.calib = calib
        self._broadcast = broadcast
        self._interval = hand_interval_s
        self.hand_alert = False
        self.latest: dict[str, VisionEvent] = {}
        self._task: asyncio.Task | None = None

    # -- inference -------------------------------------------------------
    async def _infer(self, mode: Mode, frame: Frame):
        """Run one model off-loop and wrap it in a result with measured inference_ms."""
        started = time.perf_counter()
        if mode == "detection":
            model, call = self.models.detector, self.models.detector.detect
        elif mode == "quality":
            model, call = self.models.quality, self.models.quality.classify
        else:
            model, call = self.models.stack_height, self.models.stack_height.estimate
        output = await asyncio.to_thread(call, frame)
        ms = (time.perf_counter() - started) * 1000
        cls = {"detection": DetectionResult, "quality": QualityResult,
               "stack_height": StackHeightResult}[mode]
        result = cls(task=mode, model=model.info, frame=frame.meta(),
                     inference_ms=ms, output=output)
        issues = out_of_frame_issues(result)
        if issues:
            raise ModelResponseError("; ".join(issues))
        return result

    def _error(self, mode: Mode, frame_id: str, message: str) -> VisionEvent:
        return VisionEvent(mode=mode, result=None, judgement=None, error=message, frame_id=frame_id)

    async def _detect(self, frame: Frame) -> tuple[DetectionResult, DetectionSummary]:
        result = await self._infer("detection", frame)
        return result, summarize_detection(result.output)

    async def _set_hand(self, value: bool) -> None:
        if value != self.hand_alert:
            self.hand_alert = value
            await self._safe_broadcast({"type": "alarm", "data": {"hand": value}})

    async def _safe_broadcast(self, msg: dict) -> None:
        try:
            await self._broadcast(msg)
        except Exception:
            log.exception("broadcast failed")

    async def run(self, mode: Mode, target_object_id: int | None = None) -> VisionEvent:
        try:
            frame = self.camera.read()
        except Exception:
            log.exception("camera read failed")
            return self._error(mode, "", MODEL_ERROR)
        try:
            event = await self._run(mode, frame, target_object_id)
        except (ValidationError, ModelResponseError, ValueError) as exc:
            log.warning("vision %s failed: %s", mode, exc)
            return self._error(mode, frame.id, MODEL_ERROR)
        except Exception:
            log.exception("vision %s crashed", mode)
            return self._error(mode, frame.id, MODEL_ERROR)
        if event.error is None:
            self.latest[mode] = event
            if mode == "detection":
                await self._set_hand(event.judgement.hand_alert)
            await self._safe_broadcast({"type": "vision", "data": event.model_dump(mode="json")})
        return event

    async def _run(self, mode: Mode, frame: Frame, target: int | None) -> VisionEvent:
        if mode == "detection":
            result, summary = await self._detect(frame)
            return VisionEvent(mode=mode, result=result, judgement=summary, frame_id=frame.id)
        if mode == "stack_height":
            result = await self._infer(mode, frame)
            return VisionEvent(mode=mode, result=result,
                               judgement=judge_stack(result.output, self.calib), frame_id=frame.id)
        # quality
        det = self.latest.get("detection")
        if det is None:
            det = await self.run("detection")
            if det.error:
                return det.model_copy(update={"mode": "quality"})
        source = self.camera.get_frame(det.frame_id)
        if source is None:  # detection frame evicted: never crop a different frame
            det = await self.run("detection")
            if det.error:
                return det.model_copy(update={"mode": "quality"})
            source = self.camera.get_frame(det.frame_id)
            if source is None:
                return self._error(mode, frame.id, MODEL_ERROR)
        obj = next((o for o in det.result.output.objects if o.id == target), None)
        if target is None or obj is None or obj.kind == "hand":
            return self._error(mode, frame.id, TARGET_MISSING)
        roi = crop(source, obj.bbox, obj.id)
        result = await self._infer(mode, roi)
        return VisionEvent(mode=mode, result=result, judgement=judge_quality(result.output),
                           frame_id=source.id)

    # -- hand watch ------------------------------------------------------
    async def hand_watch_once(self) -> None:
        frame = self.camera.read(remember=False)
        try:
            _, summary = await self._detect(frame)
        except Exception as exc:
            log.warning("hand watch failed, keeping last state: %s", exc)
            return
        await self._set_hand(summary.hand_alert)

    async def _loop(self) -> None:
        while True:
            try:
                await self.hand_watch_once()
            except Exception:
                log.exception("hand watch iteration failed")
            await asyncio.sleep(self._interval)

    def start(self) -> None:
        if self._task is None or self._task.done():
            self._task = asyncio.get_running_loop().create_task(self._loop())

    async def stop(self) -> None:
        task, self._task = self._task, None
        if task:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
