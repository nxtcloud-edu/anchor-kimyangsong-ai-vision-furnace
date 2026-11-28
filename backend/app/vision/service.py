import asyncio
import contextlib
import logging
import threading
import time
from collections.abc import Awaitable, Callable
from typing import Literal

from pydantic import BaseModel, ValidationError

from app.camera.frame import Frame, crop
from app.camera.manager import CameraManager
from app.vision.adapters.http import ModelResponseError
from app.vision.calib import StackCalib
from app.vision.contracts import (
    BBox,
    DetectedObject,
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
REMATCH_MIN_IOU = 0.3


def iou(a: BBox, b: BBox) -> float:
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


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
        on_hand_change: Callable[[bool], None] | None = None,
    ):
        self.models = models
        self.camera = camera
        self.calib = calib
        self._broadcast = broadcast
        self._interval = hand_interval_s
        self.hand_alert = False
        self.latest: dict[str, VisionEvent] = {}
        self._task: asyncio.Task | None = None
        self._on_hand_change = on_hand_change
        # Real models (YOLO/PyTorch) are not thread-safe: one call per model slot at a time.
        self._locks: dict[Mode, threading.Lock] = {
            "detection": threading.Lock(), "quality": threading.Lock(), "stack_height": threading.Lock(),
        }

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
        lock = self._locks[mode]

        def guarded(f: Frame):
            with lock:
                return call(f)

        output = await asyncio.to_thread(guarded, frame)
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
            if self._on_hand_change is not None:
                try:
                    self._on_hand_change(value)
                except Exception:
                    log.exception("hand change hook failed")
            await self._safe_broadcast({"type": "alarm", "data": {"hand": value}})

    async def _safe_broadcast(self, msg: dict) -> None:
        try:
            await self._broadcast(msg)
        except Exception:
            log.exception("broadcast failed")

    async def run(self, mode: Mode, target_object_id: int | None = None) -> VisionEvent:
        frame: Frame | None = None
        if mode != "quality":  # quality crops the stored detection frame; it never reads a new one
            try:
                frame = self.camera.read()
            except Exception:
                log.exception("camera read failed")
                return self._error(mode, "", MODEL_ERROR)
        frame_id = frame.id if frame else ""
        try:
            if frame is None:
                event = await self._quality(target_object_id)
            else:
                event = await self._run(mode, frame)
        except (ValidationError, ModelResponseError, ValueError) as exc:
            log.warning("vision %s failed: %s", mode, exc)
            return self._error(mode, frame_id, MODEL_ERROR)
        except Exception:
            log.exception("vision %s crashed", mode)
            return self._error(mode, frame_id, MODEL_ERROR)
        if event.error is None:
            self.latest[mode] = event
            if mode == "detection":
                await self._set_hand(event.judgement.hand_alert)
            await self._safe_broadcast({"type": "vision", "data": event.model_dump(mode="json")})
        return event

    async def _run(self, mode: Mode, frame: Frame) -> VisionEvent:
        if mode == "detection":
            result, summary = await self._detect(frame)
            return VisionEvent(mode=mode, result=result, judgement=summary, frame_id=frame.id)
        result = await self._infer(mode, frame)
        return VisionEvent(mode=mode, result=result,
                           judgement=judge_stack(result.output, self.calib), frame_id=frame.id)

    async def _quality(self, target: int | None) -> VisionEvent:
        if target is None:
            return self._error("quality", "", TARGET_MISSING)
        det = self.latest.get("detection")
        source = self.camera.get_frame(det.frame_id) if det else None
        if det is not None and source is not None:
            obj = _by_id(det, target)
        else:
            # Re-detect is unavoidable: the detection frame was evicted (or never taken).
            previous = _by_id(det, target) if det is not None else None
            if det is not None and previous is None:
                return self._error("quality", det.frame_id, TARGET_MISSING)
            fresh = await self.run("detection")
            if fresh.error:
                return fresh.model_copy(update={"mode": "quality"})
            source = self.camera.get_frame(fresh.frame_id)
            if source is None:
                return self._error("quality", fresh.frame_id, MODEL_ERROR)
            # Ids are only stable within one detection: follow the previous box, not the id.
            obj = _best_overlap(fresh, previous.bbox) if previous else _by_id(fresh, target)
        if obj is None:
            return self._error("quality", source.id, TARGET_MISSING)
        roi = crop(source, obj.bbox, obj.id)
        result = await self._infer("quality", roi)
        # The service, not the model, decides which object this verdict belongs to.
        output = result.output.model_copy(update={"target_object_id": roi.roi_of})
        result = result.model_copy(update={"output": output})
        return VisionEvent(mode="quality", result=result, judgement=judge_quality(output),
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


def _by_id(event: VisionEvent, target: int) -> DetectedObject | None:
    obj = next((o for o in event.result.output.objects if o.id == target), None)
    return obj if obj is not None and obj.kind != "hand" else None


def _best_overlap(event: VisionEvent, bbox: BBox) -> DetectedObject | None:
    scored = [(iou(o.bbox, bbox), o) for o in event.result.output.objects if o.kind != "hand"]
    best = max(scored, key=lambda t: t[0], default=(0.0, None))
    return best[1] if best[0] >= REMATCH_MIN_IOU else None
