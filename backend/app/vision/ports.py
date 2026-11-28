from typing import Protocol

from app.camera.frame import Frame
from app.vision.contracts import (
    DetectionOutput,
    ModelInfo,
    QualityOutput,
    StackHeightOutput,
)


class Detector(Protocol):
    info: ModelInfo

    def detect(self, frame: Frame) -> DetectionOutput: ...


class QualityClassifier(Protocol):
    info: ModelInfo

    def classify(self, roi: Frame) -> QualityOutput: ...


class StackHeightEstimator(Protocol):
    info: ModelInfo

    def estimate(self, frame: Frame) -> StackHeightOutput: ...
