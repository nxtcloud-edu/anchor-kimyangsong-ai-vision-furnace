import random

from app.camera.frame import crop
from app.vision.adapters.mock import (
    MockDetector,
    MockQualityClassifier,
    MockStackHeightEstimator,
)
from app.vision.fixtures import Fixture, FixtureFrame
from app.vision.contracts import DetectionOutput, StackHeightOutput
from tests.vision.conftest import blank_frame, frame_for
from tests.vision.contract_suite import check_detector, check_quality, check_stack

NO_WAIT = (0, 0)


def test_mock_detector_returns_fixture_without_jitter(store):
    d = MockDetector(store, jitter=0, latency_s=NO_WAIT)
    out = d.detect(frame_for(store, "tray"))
    assert [o.kind for o in out.objects] == ["single", "single", "hand"]
    assert out.objects[0].bbox == (4, 4, 20, 20)


def test_mock_jitter_keeps_contract(store):
    d = MockDetector(store, rng=random.Random(1), jitter=0.05, latency_s=NO_WAIT)
    moved = False
    for _ in range(50):
        r = check_detector(d, frame_for(store, "tray"))
        moved |= r.output.objects[0].bbox != (4, 4, 20, 20)
    assert moved


def test_jitter_clamps_boxes_at_frame_edge(store):
    d = MockDetector(store, rng=random.Random(3), jitter=0.2, latency_s=NO_WAIT)
    for _ in range(50):
        check_detector(d, frame_for(store, "tray"))


def test_unknown_source_returns_empty(store):
    assert MockDetector(store, latency_s=NO_WAIT).detect(blank_frame(key="nope")).objects == []
    assert MockDetector(store, latency_s=NO_WAIT).detect(blank_frame()).objects == []


def test_quality_uses_roi_of(store):
    f = frame_for(store, "tray")
    roi = crop(f, (1, 1, 10, 10), object_id=0)
    q = MockQualityClassifier(store, jitter=0, latency_s=NO_WAIT).classify(roi)
    assert q.target_object_id == 0 and q.defects[0].type == "crack"


def test_quality_jitter_keeps_contract(store):
    roi = crop(frame_for(store, "tray"), (1, 1, 10, 10), object_id=0)
    c = MockQualityClassifier(store, rng=random.Random(2), jitter=0.1, latency_s=NO_WAIT)
    for _ in range(30):
        check_quality(c, roi)


def test_quality_default_is_good_when_unlabeled(store):
    roi = crop(frame_for(store, "tray"), (1, 1, 10, 10), object_id=1)
    q = MockQualityClassifier(store, jitter=0, latency_s=NO_WAIT).classify(roi)
    assert q.defect_score == 0.05 and q.defects == [] and q.target_object_id == 1


def test_stack_returns_fixture_and_keeps_contract(store):
    e = MockStackHeightEstimator(store, rng=random.Random(4), jitter=0.05, latency_s=NO_WAIT)
    for _ in range(30):
        r = check_stack(e, frame_for(store, "stack"))
    assert len(r.output.crucibles) == 2 and r.output.in_view
    exact = MockStackHeightEstimator(store, jitter=0, latency_s=NO_WAIT)
    assert exact.estimate(frame_for(store, "stack")).top_edge_y == 16


def test_stack_unknown_source_is_not_in_view(store):
    out = MockStackHeightEstimator(store, latency_s=NO_WAIT).estimate(blank_frame(key="nope"))
    assert out.crucibles == [] and out.in_view is False


def test_video_fixture_follows_time(store):
    f0 = DetectionOutput(objects=[])
    s1 = StackHeightOutput(crucibles=[], top_edge_y=None,
                           seat_offset_px={"u": 0, "v": 0}, in_view=False)
    fx = Fixture(scenario="v", source="s.mp4",
                 frames=[FixtureFrame(t=0, detection=f0, stack_height=s1),
                         FixtureFrame(t=2, detection=f0, stack_height=s1)])
    assert fx.at(1.9) is fx.frames[0] and fx.at(2.0) is fx.frames[1]
    assert fx.at(-1) is fx.frames[0]


def test_fixture_without_frames_uses_top_level(store):
    fx = store.get("tray")
    assert fx.at(5.0).detection is fx.detection


def test_check_quality_rejects_out_of_roi_defect_bbox():
    import pytest
    from dataclasses import replace
    from app.vision.contracts import Defect, ModelInfo, QualityOutput
    from tests.vision.conftest import blank_frame

    class Bad:
        info = ModelInfo(name="bad", version="0")

        def __init__(self, bbox, target=1):
            self.bbox, self.target = bbox, target

        def classify(self, roi):
            return QualityOutput(target_object_id=self.target, defect_score=0.5,
                                 defects=[Defect(type="crack", score=0.5, bbox=self.bbox)])

    roi = replace(blank_frame(w=20, h=10), roi_of=1)
    check_quality(Bad((1, 1, 5, 5)), roi)
    with pytest.raises(AssertionError):
        check_quality(Bad((1, 1, 25, 5)), roi)
    with pytest.raises(AssertionError):
        check_quality(Bad((1, 1, 5, 5), target=2), roi)
