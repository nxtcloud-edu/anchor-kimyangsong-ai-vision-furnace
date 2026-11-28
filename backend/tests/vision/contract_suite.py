"""Reusable contract checks for any Detector / QualityClassifier / StackHeightEstimator."""
from app.camera.frame import Frame
from app.vision.contracts import (
    DetectionResult,
    QualityResult,
    StackHeightResult,
    out_of_frame_issues,
)


def check_detector(detector, frame: Frame) -> DetectionResult:
    out = detector.detect(frame)
    result = DetectionResult.model_validate(
        DetectionResult(
            task="detection", model=detector.info, frame=frame.meta(),
            inference_ms=0.0, output=out,
        ).model_dump()
    )
    assert out_of_frame_issues(result) == []
    return result


def check_quality(classifier, roi: Frame) -> QualityResult:
    out = classifier.classify(roi)
    result = QualityResult.model_validate(
        QualityResult(
            task="quality", model=classifier.info, frame=roi.meta(),
            inference_ms=0.0, output=out,
        ).model_dump()
    )
    assert out_of_frame_issues(result) == []
    assert out.target_object_id == roi.roi_of
    for i, d in enumerate(out.defects):
        if d.bbox is not None:
            x1, y1, x2, y2 = d.bbox
            assert 0 <= x1 < x2 <= roi.width and 0 <= y1 < y2 <= roi.height, (
                f"defects[{i}].bbox outside ROI {roi.width}x{roi.height}"
            )
    return result


def check_stack(estimator, frame: Frame) -> StackHeightResult:
    out = estimator.estimate(frame)
    result = StackHeightResult.model_validate(
        StackHeightResult(
            task="stack_height", model=estimator.info, frame=frame.meta(),
            inference_ms=0.0, output=out,
        ).model_dump()
    )
    assert out_of_frame_issues(result) == []
    return result
