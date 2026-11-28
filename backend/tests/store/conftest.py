import pytest

from app.store.db import init_db, make_engine
from app.store.schedules import ScheduleRepo
from app.store.settings import SettingsRepo


@pytest.fixture
def engine():
    e = make_engine("sqlite://")
    init_db(e)
    return e


@pytest.fixture
def repo(engine):
    return ScheduleRepo(engine)


@pytest.fixture
def srepo(engine):
    return SettingsRepo(engine)
