from app.vision.fixtures import FixtureStore
from tests.vision.conftest import MINI


def test_store_lists_and_loads(store):
    assert store.keys() == ["stack", "tray"]
    fx = store.get("tray")
    assert fx.quality[0].defects[0].type == "crack"
    assert store.source_path("tray") == MINI / "tray" / "frame.png"


def test_empty_dir_has_no_keys(tmp_path):
    assert FixtureStore(tmp_path / "missing").keys() == []
