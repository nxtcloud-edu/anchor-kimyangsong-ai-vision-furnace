"""Final review fixes for VisionService: model locking and quality frame handling."""
import asyncio
import threading
import time

import pytest
from pydantic import ValidationError

from app.vision.contracts import DetectedObject, DetectionOutput, ModelInfo, QualityOutput
from tests.vision.test_service import make


class ExclusiveDetector:
    """Fails the test if two threads are ever inside detect() at once."""

    info = ModelInfo(name="exclusive", version="0")

    def __init__(self):
        self._guard = threading.Lock()
        self.overlaps = 0
        self.calls = 0

    def detect(self, frame) -> DetectionOutput:
        if not self._guard.acquire(blocking=False):
            self.overlaps += 1
            return DetectionOutput(objects=[])
        try:
            self.calls += 1
            time.sleep(0.05)
            return DetectionOutput(objects=[])
        finally:
            self._guard.release()


async def test_model_is_never_entered_concurrently():
    det = ExclusiveDetector()
    service, _, _, _ = make({"detector": det})
    await asyncio.gather(*([service.hand_watch_once() for _ in range(3)]
                           + [service.run("detection") for _ in range(3)]))
    assert det.calls == 6 and det.overlaps == 0


async def test_quality_does_not_read_or_remember_frames():
    service, _, demo, _ = make()
    demo.set_scenario("tray_post_sinter")
    det = await service.run("detection")
    reads = []
    real_read = service.camera.read

    def counting_read(*a, **k):
        reads.append(k)
        return real_read(*a, **k)

    service.camera.read = counting_read
    for _ in range(15):
        ev = await service.run("quality", target_object_id=3)
        assert ev.error is None
    assert reads == []
    assert service.camera.get_frame(det.frame_id) is not None
    assert ev.frame_id == det.frame_id


class ShiftedIdsDetector:
    """Second call returns the same boxes with different ids (like a real re-detect)."""

    info = ModelInfo(name="shift", version="0")
    BOXES = [(10, 10, 100, 100), (200, 200, 300, 300)]

    def __init__(self):
        self.n = 0

    def detect(self, frame) -> DetectionOutput:
        self.n += 1
        boxes = self.BOXES if self.n == 1 else list(reversed(self.BOXES))
        return DetectionOutput(objects=[
            DetectedObject(id=i + 1, kind="single", sinter="post", bbox=b, score=0.9)
            for i, b in enumerate(boxes)
        ])


class EchoQuality:
    """Records the ROI it got and returns a bogus target id (the service must not trust it)."""

    info = ModelInfo(name="echo", version="0")

    def __init__(self):
        self.rois = []

    def classify(self, roi) -> QualityOutput:
        self.rois.append((roi.roi_of, roi.width, roi.height))
        return QualityOutput(target_object_id=999, defect_score=0.1, defects=[])


async def test_quality_rematches_target_by_iou_after_eviction():
    det, q = ShiftedIdsDetector(), EchoQuality()
    service, _, demo, _ = make({"detector": det, "quality": q})
    demo.set_scenario("tray_post_sinter")
    old = await service.run("detection")  # id 1 → (10,10,100,100)
    for _ in range(12):
        service.camera.read()  # evict the detection frame
    ev = await service.run("quality", target_object_id=1)
    assert ev.error is None
    # After the re-detect the same box carries id 2; the service follows the box, not the id.
    assert q.rois == [(2, 90, 90)]
    assert ev.result.output.target_object_id == 2
    assert ev.frame_id == service.latest["detection"].frame_id != old.frame_id


class VanishingDetector(ShiftedIdsDetector):
    def detect(self, frame) -> DetectionOutput:
        self.n += 1
        boxes = self.BOXES if self.n == 1 else [(400, 10, 500, 100)]
        return DetectionOutput(objects=[
            DetectedObject(id=i + 1, kind="single", sinter="post", bbox=b, score=0.9)
            for i, b in enumerate(boxes)
        ])


async def test_quality_target_missing_when_no_box_overlaps_after_eviction():
    service, _, demo, _ = make({"detector": VanishingDetector(), "quality": EchoQuality()})
    demo.set_scenario("tray_post_sinter")
    await service.run("detection")
    for _ in range(12):
        service.camera.read()
    ev = await service.run("quality", target_object_id=1)
    assert ev.error == "대상을 찾을 수 없습니다"


async def test_quality_output_target_is_stamped_by_service():
    q = EchoQuality()
    service, _, demo, _ = make({"quality": q})
    demo.set_scenario("tray_post_sinter")
    await service.run("detection")
    ev = await service.run("quality", target_object_id=3)
    assert ev.error is None and ev.result.output.target_object_id == 3


def test_duplicate_object_ids_are_rejected():
    obj = {"kind": "single", "sinter": "pre", "bbox": (0, 0, 5, 5), "score": 0.5}
    with pytest.raises(ValidationError):
        DetectionOutput(objects=[{"id": 1, **obj}, {"id": 1, **obj}])


class DuplicateIdsDetector:
    info = ModelInfo(name="dup", version="0")

    def detect(self, frame):
        obj = {"kind": "single", "sinter": "pre", "bbox": (0, 0, 5, 5), "score": 0.5}
        return DetectionOutput.model_validate({"objects": [{"id": 1, **obj}, {"id": 1, **obj}]})


async def test_duplicate_ids_from_model_are_a_model_error():
    service, sent, _, _ = make({"detector": DuplicateIdsDetector()})
    ev = await service.run("detection")
    assert ev.error == "모델 응답 오류" and sent == []
