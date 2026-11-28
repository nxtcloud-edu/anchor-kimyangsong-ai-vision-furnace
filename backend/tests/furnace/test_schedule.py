import pytest
from pydantic import ValidationError

from app.furnace.schedule import (
    ZIRCONIA_1530,
    Stage,
    heat_stage_count,
    max_temp,
    total_minutes,
)


def test_zirconia_total():
    assert total_minutes(ZIRCONIA_1530.stages) == pytest.approx(361.75)


def test_max_and_heat_count():
    assert (max_temp(ZIRCONIA_1530.stages), heat_stage_count(ZIRCONIA_1530.stages)) == (1530, 2)


def test_target_limit():
    with pytest.raises(ValidationError):
        Stage(name="x", kind="heat", target_c=1561, rate_c_per_min=5)


def test_heat_requires_rate():
    with pytest.raises(ValidationError):
        Stage(name="x", kind="heat", target_c=500, rate_c_per_min=None)


def test_schedule_roundtrip():
    from app.furnace.schedule import Schedule

    assert Schedule.model_validate(ZIRCONIA_1530.model_dump()) == ZIRCONIA_1530


def test_empty_stages_rejected():
    from app.furnace.schedule import Schedule

    with pytest.raises(ValidationError):
        Schedule(name="x", stages=[])
