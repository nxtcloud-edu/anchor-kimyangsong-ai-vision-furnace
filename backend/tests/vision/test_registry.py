import pytest

from app.vision.registry import VisionConfig, build_models
from app.vision.adapters.mock import MockDetector


def test_build_models_defaults_to_mock(store):
    m = build_models(VisionConfig(), store)
    assert isinstance(m.detector, MockDetector)
    assert m.quality is not None and m.stack_height is not None


def test_build_models_python_spec(store):
    m = build_models(VisionConfig(detector="python:tests.vision.dummy:DummyDetector",
                                  options={"detector": {"label": "x"}}), store)
    assert m.detector.info.name == "dummy" and m.detector.label == "x"


def test_build_models_unknown_spec(store):
    with pytest.raises(ValueError, match="unknown model spec: foo"):
        build_models(VisionConfig(detector="foo"), store)


def test_build_models_http_not_implemented(store):
    with pytest.raises(NotImplementedError):
        build_models(VisionConfig(quality="http:http://localhost:9000"), store)
