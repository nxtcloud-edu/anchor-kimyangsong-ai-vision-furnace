import json
from pathlib import Path

from pydantic import BaseModel

from app.vision.contracts import DetectionOutput, QualityOutput, StackHeightOutput


class FixtureFrame(BaseModel):
    t: float
    detection: DetectionOutput | None = None
    stack_height: StackHeightOutput | None = None


class Fixture(BaseModel):
    scenario: str
    source: str
    detection: DetectionOutput | None = None
    quality: dict[int, QualityOutput] = {}
    stack_height: StackHeightOutput | None = None
    frames: list[FixtureFrame] = []

    def at(self, t: float) -> FixtureFrame:
        if not self.frames:
            return FixtureFrame(
                t=0.0, detection=self.detection, stack_height=self.stack_height
            )
        chosen = self.frames[0]
        for fr in self.frames:
            if fr.t <= t:
                chosen = fr
        return chosen


class FixtureStore:
    """Scenario folders: <samples_dir>/<key>/fixture.json plus its source media."""

    def __init__(self, samples_dir: Path):
        self._dir = Path(samples_dir)
        self._cache: dict[str, Fixture] = {}

    def keys(self) -> list[str]:
        if not self._dir.is_dir():
            return []
        return sorted(p.parent.name for p in self._dir.glob("*/fixture.json"))

    def get(self, key: str) -> Fixture:
        if key not in self._cache:
            text = (self._dir / key / "fixture.json").read_text()
            self._cache[key] = Fixture.model_validate(json.loads(text))
        return self._cache[key]

    def source_path(self, key: str) -> Path:
        return self._dir / key / self.get(key).source
