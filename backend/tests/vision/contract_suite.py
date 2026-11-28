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
