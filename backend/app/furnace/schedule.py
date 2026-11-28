"""소성 스케줄 모델과 계산 함수."""

from typing import Literal

from pydantic import BaseModel, Field, model_validator

MAX_TARGET_C = 1560.0
OPEN_COOL_RATE_C_PER_MIN = 20.0


class Stage(BaseModel):
    name: str
    kind: Literal["dry", "heat", "cool", "open"]
    target_c: float
    rate_c_per_min: float | None = None
    hold_min: float = 0

    @model_validator(mode="after")
    def _check(self) -> "Stage":
        if self.target_c > MAX_TARGET_C:
            raise ValueError(f"target_c must be <= {MAX_TARGET_C:g}")
        if self.hold_min < 0:
            raise ValueError("hold_min must be >= 0")
        if self.kind in ("heat", "cool") and (self.rate_c_per_min is None or self.rate_c_per_min <= 0):
            raise ValueError("heat/cool stages need a positive rate_c_per_min")
        return self


class Schedule(BaseModel):
    id: int | None = None
    name: str
    folder: str = ""
    favorite: bool = False
    stages: list[Stage] = Field(min_length=1)


def ramp_rate(stage: Stage) -> float | None:
    """Setpoint slope in °C/min, or None if the stage does not move the setpoint."""
    if stage.kind == "dry":
        return None
    if stage.kind == "open":
        return stage.rate_c_per_min or OPEN_COOL_RATE_C_PER_MIN
    return stage.rate_c_per_min


def total_minutes(stages: list[Stage], ambient_c: float = 25.0) -> float:
    temp = ambient_c
    total = 0.0
    for st in stages:
        rate = ramp_rate(st)
        if rate is not None:
            total += abs(st.target_c - temp) / rate
            temp = st.target_c
        total += st.hold_min
    return total


def max_temp(stages: list[Stage]) -> float:
    return max((s.target_c for s in stages if s.kind != "dry"), default=0.0)


def heat_stage_count(stages: list[Stage]) -> int:
    return sum(1 for s in stages if s.kind == "heat")


ZIRCONIA_1530 = Schedule(
    id=None,
    name="지르코니아 1530",
    stages=[
        Stage(name="건조", kind="dry", target_c=10, rate_c_per_min=None, hold_min=0),
        Stage(name="가열 1", kind="heat", target_c=900, rate_c_per_min=20, hold_min=0),
        Stage(name="가열 2", kind="heat", target_c=1530, rate_c_per_min=5, hold_min=120),
        Stage(name="냉각 1", kind="cool", target_c=900, rate_c_per_min=15, hold_min=0),
        Stage(name="냉각 2", kind="cool", target_c=300, rate_c_per_min=20, hold_min=0),
        Stage(name="오픈 온도", kind="open", target_c=300, rate_c_per_min=None, hold_min=0),
    ],
)
