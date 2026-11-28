import pytest
from pydantic import ValidationError

from app.store.settings import SafeMode


def test_settings_defaults(srepo):
    assert srepo.get().tray_limit_c == 400


def test_settings_patch_nested(srepo):
    assert srepo.update({"safe_mode": {"enabled": True}}).safe_mode == SafeMode(enabled=True, wait_min=30)
    assert srepo.get().safe_mode.enabled is True


def test_settings_range(srepo):
    with pytest.raises(ValidationError):
        srepo.update({"idle_temp_c": 650})
    with pytest.raises(ValidationError):
        srepo.update({"safe_mode": {"wait_min": 4}})
    assert srepo.get().idle_temp_c == 300


def test_settings_persist_and_language(srepo):
    srepo.update({"volume": 10, "device_alias": "A", "language": "en"})
    s = srepo.get()
    assert (s.volume, s.device_alias, s.language) == (10, "A", "en")
    with pytest.raises(ValidationError):
        srepo.update({"language": "fr"})
