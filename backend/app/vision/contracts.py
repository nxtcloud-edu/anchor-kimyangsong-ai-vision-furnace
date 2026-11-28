"""Vision model response contracts. Coordinates are original-frame pixels."""
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

BBox = tuple[float, float, float, float]  # x1, y1, x2, y2
Score = Annotated[float, Field(ge=0, le=1)]


def _check_bbox(bbox: BBox) -> BBox:
    x1, y1, x2, y2 = bbox
    if not (x1 < x2 and y1 < y2):
        raise ValueError("bbox must satisfy x1 < x2 and y1 < y2")
    return bbox


class ModelInfo(BaseModel):
    name: str
    version: str


class FrameMeta(BaseModel):
    id: str
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    captured_at: datetime


class DetectedObject(BaseModel):
    id: int
    kind: Literal["single", "bridge", "hand"]
    sinter: Literal["pre", "post"] | None
    bbox: BBox
    score: Score

    @model_validator(mode="after")
    def _check(self) -> "DetectedObject":
        _check_bbox(self.bbox)
        if self.kind == "hand" and self.sinter is not None:
            raise ValueError("hand must not have sinter")
        if self.kind != "hand" and self.sinter is None:
            raise ValueError("prosthesis requires sinter")
        return self


class DetectionOutput(BaseModel):
    objects: list[DetectedObject]

    @model_validator(mode="after")
    def _unique_ids(self) -> "DetectionOutput":
        ids = [o.id for o in self.objects]
        if len(ids) != len(set(ids)):
            raise ValueError("object ids must be unique")
        return self


class Defect(BaseModel):
    type: Literal["crack", "stain", "chip", "other"]
    score: Score
    bbox: BBox | None

    @model_validator(mode="after")
    def _check(self) -> "Defect":
        if self.bbox is not None:
            _check_bbox(self.bbox)
        return self


class QualityOutput(BaseModel):
    target_object_id: int | None
    defect_score: Score
    defects: list[Defect]


class Crucible(BaseModel):
    tier: int
    polygon: list[tuple[float, float]] = Field(min_length=3)
    score: Score


class SeatOffset(BaseModel):
    u: float
    v: float


class StackHeightOutput(BaseModel):
    crucibles: list[Crucible]
    top_edge_y: float | None
    seat_offset_px: SeatOffset
    in_view: bool


class _ResultBase(BaseModel):
    model: ModelInfo
    frame: FrameMeta
    inference_ms: float = Field(ge=0)


class DetectionResult(_ResultBase):
    task: Literal["detection"]
    output: DetectionOutput


class QualityResult(_ResultBase):
    task: Literal["quality"]
    output: QualityOutput


class StackHeightResult(_ResultBase):
    task: Literal["stack_height"]
    output: StackHeightOutput


VisionResult = Annotated[
    DetectionResult | QualityResult | StackHeightResult, Field(discriminator="task")
]


def out_of_frame_issues(result: DetectionResult | QualityResult | StackHeightResult) -> list[str]:
    """Report geometry that lies outside the frame. Quality boxes are ROI-relative, so skipped."""
    w, h = result.frame.width, result.frame.height
    where = f"outside frame {w}x{h}"
    issues: list[str] = []
    if isinstance(result, DetectionResult):
        for i, obj in enumerate(result.output.objects):
            x1, y1, x2, y2 = obj.bbox
            if x1 < 0 or y1 < 0 or x2 > w or y2 > h:
                issues.append(f"objects[{i}].bbox {where}")
    elif isinstance(result, StackHeightResult):
        for i, c in enumerate(result.output.crucibles):
            for j, (x, y) in enumerate(c.polygon):
                if not (0 <= x <= w and 0 <= y <= h):
                    issues.append(f"crucibles[{i}].polygon[{j}] {where}")
        top = result.output.top_edge_y
        if top is not None and not (0 <= top <= h):
            issues.append(f"top_edge_y {where}")
    return issues
