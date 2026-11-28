import importlib
from dataclasses import dataclass

from pydantic import BaseModel

from app.vision.adapters.http import (
    HttpDetector,
    HttpQualityClassifier,
    HttpStackHeightEstimator,
)
from app.vision.adapters.mock import (
    MockDetector,
    MockQualityClassifier,
    MockStackHeightEstimator,
)
from app.vision.fixtures import FixtureStore
from app.vision.ports import Detector, QualityClassifier, StackHeightEstimator


class VisionConfig(BaseModel):
    detector: str = "mock"
    quality: str = "mock"
    stack_height: str = "mock"
    options: dict[str, dict] = {}


@dataclass
class VisionModels:
    detector: Detector
    quality: QualityClassifier
    stack_height: StackHeightEstimator


_MOCKS = {
    "detector": MockDetector,
    "quality": MockQualityClassifier,
    "stack_height": MockStackHeightEstimator,
}

_HTTP = {
    "detector": HttpDetector,
    "quality": HttpQualityClassifier,
    "stack_height": HttpStackHeightEstimator,
}


def _build(slot: str, spec: str, cfg: VisionConfig, store: FixtureStore):
    kwargs = cfg.options.get(slot, {})
    if spec == "mock":
        return _MOCKS[slot](store, **kwargs)
    if spec.startswith("http:"):
        return _HTTP[slot](spec[len("http:"):], **kwargs)
    if spec.startswith("python:"):
        module, sep, attr = spec[len("python:"):].partition(":")
        if sep and module and attr:
            return getattr(importlib.import_module(module), attr)(**kwargs)
    raise ValueError(f"unknown model spec: {spec}")


def build_models(cfg: VisionConfig, store: FixtureStore) -> VisionModels:
    return VisionModels(
        detector=_build("detector", cfg.detector, cfg, store),
        quality=_build("quality", cfg.quality, cfg, store),
        stack_height=_build("stack_height", cfg.stack_height, cfg, store),
    )
