import random
import time

from app.camera.frame import Frame
from app.vision.contracts import (
    BBox,
    Crucible,
    DetectedObject,
    DetectionOutput,
    Defect,
    ModelInfo,
    QualityOutput,
    SeatOffset,
    StackHeightOutput,
)
from app.vision.fixtures import FixtureStore

DEFAULT_LATENCY = (0.40, 0.55)
GOOD_SCORE = 0.05


class _MockBase:
    def __init__(
        self,
        store: FixtureStore,
        rng: random.Random | None = None,
        jitter: float = 0.02,
        latency_s: tuple[float, float] = DEFAULT_LATENCY,
    ):
        self._store = store
        self._rng = rng or random.Random()
        self._jitter = jitter
        self._latency = latency_s

    def _wait(self) -> None:
        delay = self._rng.uniform(*self._latency)
        if delay > 0:
            time.sleep(delay)

    def _fixture(self, frame: Frame):
        if frame.source_key is None or frame.source_key not in self._store.keys():
            return None
        return self._store.get(frame.source_key)

    def _noise(self, amp: float) -> float:
        return self._rng.uniform(-amp, amp) if amp else 0.0

    def _score(self, s: float) -> float:
        return min(1.0, max(0.0, s + self._noise(self._jitter)))

    def _coord(self, v: float, hi: float) -> float:
        return min(hi, max(0.0, v + self._noise(self._jitter * 100)))

    def _box(self, box: BBox, w: int, h: int) -> BBox:
        x1, y1, x2, y2 = box
        moved = (
            self._coord(x1, w), self._coord(y1, h), self._coord(x2, w), self._coord(y2, h)
        )
        return moved if moved[0] < moved[2] and moved[1] < moved[3] else box


class MockDetector(_MockBase):
    info = ModelInfo(name="mock-detector", version="1")

    def detect(self, frame: Frame) -> DetectionOutput:
        self._wait()
        fx = self._fixture(frame)
        src = fx.at(frame.t).detection if fx else None
        if src is None:
            return DetectionOutput(objects=[])
        return DetectionOutput(objects=[
            DetectedObject(
                id=o.id, kind=o.kind, sinter=o.sinter,
                bbox=self._box(o.bbox, frame.width, frame.height),
                score=self._score(o.score),
            )
            for o in src.objects
        ])


class MockQualityClassifier(_MockBase):
    info = ModelInfo(name="mock-quality", version="1")

    def classify(self, roi: Frame) -> QualityOutput:
        self._wait()
        fx = self._fixture(roi)
        src = fx.quality.get(roi.roi_of) if fx and roi.roi_of is not None else None
        if src is None:
            return QualityOutput(target_object_id=roi.roi_of, defect_score=GOOD_SCORE, defects=[])
        return QualityOutput(
            target_object_id=roi.roi_of,
            defect_score=self._score(src.defect_score),
            defects=[
                Defect(
                    type=d.type, score=self._score(d.score),
                    bbox=self._box(d.bbox, roi.width, roi.height) if d.bbox else None,
                )
                for d in src.defects
            ],
        )


class MockStackHeightEstimator(_MockBase):
    info = ModelInfo(name="mock-stack-height", version="1")

    def estimate(self, frame: Frame) -> StackHeightOutput:
        self._wait()
        fx = self._fixture(frame)
        src = fx.at(frame.t).stack_height if fx else None
        if src is None:
            return StackHeightOutput(
                crucibles=[], top_edge_y=None,
                seat_offset_px=SeatOffset(u=0, v=0), in_view=False,
            )
        w, h = frame.width, frame.height
        return StackHeightOutput(
            crucibles=[
                Crucible(
                    tier=c.tier, score=self._score(c.score),
                    polygon=[(self._coord(x, w), self._coord(y, h)) for x, y in c.polygon],
                )
                for c in src.crucibles
            ],
            top_edge_y=None if src.top_edge_y is None else self._coord(src.top_edge_y, h),
            seat_offset_px=src.seat_offset_px,
            in_view=src.in_view,
        )
