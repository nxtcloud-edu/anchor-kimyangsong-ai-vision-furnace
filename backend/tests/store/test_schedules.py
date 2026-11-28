import pytest

from app.furnace.schedule import ZIRCONIA_1530, Schedule
from app.store.db import init_db


def test_seed(repo):
    assert [s.favorite for s in repo.list()].count(True) == 2 and len(repo.list()) == 4


def test_seed_idempotent(engine, repo):
    init_db(engine)
    assert len(repo.list()) == 4


def test_crud_roundtrip(repo):
    s = repo.create(Schedule(id=None, name="새 스케줄", stages=ZIRCONIA_1530.stages))
    assert repo.get(s.id).stages == ZIRCONIA_1530.stages
    repo.delete(s.id)
    assert repo.get(s.id) is None


def test_create_ignores_id(repo):
    s = repo.create(Schedule(id=999, name="x", stages=ZIRCONIA_1530.stages))
    assert s.id != 999


def test_update_and_favorite(repo):
    s = repo.create(Schedule(id=None, name="a", stages=ZIRCONIA_1530.stages))
    u = repo.update(s.id, Schedule(id=None, name="b", folder="f", stages=ZIRCONIA_1530.stages))
    assert (u.id, u.name, u.folder) == (s.id, "b", "f")
    assert repo.set_favorite(s.id, True).favorite is True


def test_missing_raises(repo):
    s = Schedule(id=None, name="a", stages=ZIRCONIA_1530.stages)
    with pytest.raises(KeyError):
        repo.update(12345, s)
    with pytest.raises(KeyError):
        repo.delete(12345)
    with pytest.raises(KeyError):
        repo.set_favorite(12345, True)
