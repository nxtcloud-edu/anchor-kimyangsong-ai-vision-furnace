from app.vision.contracts import DetectionOutput, ModelInfo


class DummyDetector:
    info = ModelInfo(name="dummy", version="0")

    def __init__(self, label: str):
        self.label = label

    def detect(self, frame) -> DetectionOutput:
        return DetectionOutput(objects=[])
