from app.vision.contracts import DetectionOutput, ModelInfo


class DummyDetector:
    info = ModelInfo(name="dummy", version="0")

    def __init__(self, label: str):
        self.label = label

    def detect(self, frame) -> DetectionOutput:
        return DetectionOutput(objects=[])


class DummyHandDetector:
    """A `python:` swap-in that always sees one hand (for the config swap integration test)."""

    def __init__(self, label: str = "0"):
        self.info = ModelInfo(name="dummy-hand", version=label)

    def detect(self, frame) -> DetectionOutput:
        from app.vision.contracts import DetectedObject
        return DetectionOutput(objects=[
            DetectedObject(id=1, kind="hand", sinter=None, bbox=(1, 1, 20, 20), score=0.9),
        ])
