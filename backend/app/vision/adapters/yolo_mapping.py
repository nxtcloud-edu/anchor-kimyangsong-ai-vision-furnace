"""Map YOLO class names to the detection contract."""
from collections.abc import Iterable

from app.vision.contracts import BBox, DetectedObject, DetectionOutput

YOLO_CLASSES: dict[str, tuple[str, str | None]] = {
    "single_pre": ("single", "pre"),
    "single_post": ("single", "post"),
    "bridge_pre": ("bridge", "pre"),
    "bridge_post": ("bridge", "post"),
    "hand": ("hand", None),
}


def detections_from_yolo(rows: Iterable[tuple[str, float, BBox]]) -> DetectionOutput:
    objects = []
    for i, (name, score, bbox) in enumerate(rows):
        if name not in YOLO_CLASSES:
            raise ValueError(f"unknown YOLO class: {name}")
        kind, sinter = YOLO_CLASSES[name]
        objects.append(DetectedObject(id=i, kind=kind, sinter=sinter, bbox=bbox, score=score))
    return DetectionOutput(objects=objects)
