import math
from dataclasses import dataclass, replace
from datetime import datetime

import numpy as np

from app.vision.contracts import BBox, FrameMeta


@dataclass
class Frame:
    id: str
    image: np.ndarray  # H x W x 3, RGB, uint8
    captured_at: datetime
    source_key: str | None = None
    t: float = 0.0
    roi_of: int | None = None

    @property
    def width(self) -> int:
        return int(self.image.shape[1])

    @property
    def height(self) -> int:
        return int(self.image.shape[0])

    def meta(self) -> FrameMeta:
        return FrameMeta(
            id=self.id, width=self.width, height=self.height, captured_at=self.captured_at
        )


def crop(frame: Frame, bbox: BBox, object_id: int) -> Frame:
    """Cut bbox (clamped to the frame) out of frame as an ROI frame for object_id."""
    x1, y1, x2, y2 = bbox
    cx1 = max(0, math.floor(x1))
    cy1 = max(0, math.floor(y1))
    cx2 = min(frame.width, math.ceil(x2))
    cy2 = min(frame.height, math.ceil(y2))
    if cx1 >= cx2 or cy1 >= cy2:
        raise ValueError("bbox does not overlap the frame")
    return replace(
        frame,
        id=f"{frame.id}:roi{object_id}",
        image=frame.image[cy1:cy2, cx1:cx2].copy(),
        roi_of=object_id,
    )
