"""Seed data: default schedules and a stage-profile builder."""

from sqlmodel import Session

from app.furnace.schedule import ZIRCONIA_1530, Stage
from app.store.db import ScheduleRow
from app.store.schedules import dump_stages


def zirconia_profile(peak_c: float, hold_min: float, final_rate: float = 5, mid_c: float = 900) -> list[Stage]:
    return [
        Stage(name="건조", kind="dry", target_c=10),
        Stage(name="가열 1", kind="heat", target_c=mid_c, rate_c_per_min=20),
        Stage(name="가열 2", kind="heat", target_c=peak_c, rate_c_per_min=final_rate, hold_min=hold_min),
        Stage(name="냉각 1", kind="cool", target_c=mid_c, rate_c_per_min=15),
        Stage(name="냉각 2", kind="cool", target_c=300, rate_c_per_min=20),
        Stage(name="오픈 온도", kind="open", target_c=300),
    ]


def seed_schedules(session: Session) -> None:
    items = [
        ("지르코니아 표준 1530", "", True, ZIRCONIA_1530.stages),
        ("지르코니아 스피드 1500", "", True, zirconia_profile(1500, 30, final_rate=10)),
        ("고투명 1500", "", False, zirconia_profile(1500, 120, final_rate=3)),
        ("제조사 예시 1450", "제조사 예시", False, zirconia_profile(1450, 120)),
    ]
    for name, folder, fav, stages in items:
        session.add(ScheduleRow(name=name, folder=folder, favorite=fav, stages_json=dump_stages(stages)))
