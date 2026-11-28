from collections import OrderedDict
from pathlib import Path

from app.camera.frame import Frame
from app.camera.source import FileSource
from app.vision.fixtures import FixtureStore

KEEP_FRAMES = 10


class CameraManager:
    """One lazily-created FileSource per scenario, plus the last few frames by id."""

    def __init__(self, store: FixtureStore, samples_dir: Path):
        self._store = store
        self._samples_dir = Path(samples_dir)
        self._sources: dict[str, FileSource] = {}
        self._frames: OrderedDict[str, Frame] = OrderedDict()
        keys = store.keys()
        self.current_key = "tray_pre_sinter" if "tray_pre_sinter" in keys else (keys[0] if keys else "")

    def scenarios(self) -> list[str]:
        return self._store.keys()

    def use(self, key: str) -> None:
        if key not in self._store.keys():
            raise ValueError(f"unknown scenario: {key}")
        self.current_key = key

    def read(self, remember: bool = True) -> Frame:
        key = self.current_key
        if key not in self._sources:
            self._sources[key] = FileSource(self._store.source_path(key), key)
        frame = self._sources[key].read()
        if remember:
            self.remember(frame)
        return frame

    def reconnect(self) -> None:
        """Drop cached sources so the next read reopens them."""
        self._sources.clear()

    def remember(self, frame: Frame) -> None:
        self._frames[frame.id] = frame
        self._frames.move_to_end(frame.id)
        while len(self._frames) > KEEP_FRAMES:
            self._frames.popitem(last=False)

    def get_frame(self, frame_id: str) -> Frame | None:
        return self._frames.get(frame_id)
