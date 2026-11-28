"""Stack-height calibration: danger line and seat position in original-frame pixels."""
import json
from pathlib import Path

from pydantic import BaseModel, Field


class StackCalib(BaseModel):
    calib_version: str
    danger_line: list[tuple[float, float]] = Field(min_length=1)
    px_per_mm: float = Field(gt=0)
    seat_center: tuple[float, float]
    seat_tolerance_px: float = Field(ge=0)
    seat_baseline_y: float

    def danger_y_at(self, x: float) -> float:
        """Danger-line y at x, linearly interpolated; clamped to the end values outside the line."""
        pts = sorted(self.danger_line)
        if x <= pts[0][0]:
            return pts[0][1]
        if x >= pts[-1][0]:
            return pts[-1][1]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if x0 <= x <= x1:
                if x1 == x0:
                    return y1
                return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
        return pts[-1][1]


def load_calib(path: Path) -> StackCalib:
    return StackCalib.model_validate(json.loads(Path(path).read_text(encoding="utf-8")))
