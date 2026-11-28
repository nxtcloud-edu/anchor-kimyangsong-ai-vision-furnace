from datetime import datetime, timezone

import pytest
from pydantic import TypeAdapter, ValidationError

from app.export_schemas import export_schemas
from app.vision.contracts import (
    Crucible,
    DetectedObject,
    DetectionOutput,
    DetectionResult,
    FrameMeta,
    ModelInfo,
    QualityResult,
    VisionResult,
    out_of_frame_issues,
)

NOW = datetime(2026, 11, 27, 18, 55, 2, tzinfo=timezone.utc)


def test_hand_must_not_have_sinter():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="hand", sinter="pre", bbox=(0, 0, 10, 10), score=0.9)


def test_prosthesis_requires_sinter():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter=None, bbox=(0, 0, 10, 10), score=0.9)


def test_score_must_be_0_to_1():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter="pre", bbox=(0, 0, 10, 10), score=1.2)


def test_bbox_must_be_ordered():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter="pre", bbox=(10, 10, 5, 20), score=0.5)


def test_polygon_needs_three_points():
    with pytest.raises(ValidationError):
        Crucible(tier=1, polygon=[(0, 0), (1, 1)], score=0.9)


def test_vision_result_discriminates_on_task():
    r = TypeAdapter(VisionResult).validate_python({
        "task": "quality", "model": {"name": "m", "version": "1"},
        "frame": {"id": "f1", "width": 1280, "height": 720, "captured_at": "2026-11-27T18:55:02+09:00"},
        "inference_ms": 495,
        "output": {"target_object_id": 0, "defect_score": 0.88,
                   "defects": [{"type": "crack", "score": 0.86, "bbox": None}]}})
    assert isinstance(r, QualityResult)


def test_out_of_frame_issues():
    r = DetectionResult(task="detection", model=ModelInfo(name="m", version="1"),
        frame=FrameMeta(id="f", width=1280, height=720, captured_at=NOW), inference_ms=1,
        output=DetectionOutput(objects=[DetectedObject(id=0, kind="single", sinter="pre",
                                                       bbox=(1200, 700, 1300, 730), score=0.9)]))
    assert out_of_frame_issues(r) == ["objects[0].bbox outside frame 1280x720"]


def test_export_schemas(tmp_path):
    names = {p.name for p in export_schemas(tmp_path)}
    assert names == {"detection.schema.json", "quality.schema.json",
                     "stack_height.schema.json", "vision_result.schema.json", "openapi.json"}
