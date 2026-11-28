import itertools
import time
from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from typing import Protocol

import cv2

from app.camera.frame import Frame

VIDEO_SUFFIXES = {".mp4", ".mov", ".avi", ".mkv"}


class CameraSource(Protocol):
    key: str

    def read(self) -> Frame: ...


class FileSource:
    """Replays an image (repeated) or a video (looped by wall clock) as a camera."""

    def __init__(self, path: Path, key: str, now: Callable[[], float] = time.monotonic):
        self.key = key
        self._path = Path(path)
        self._now = now
        self._counter = itertools.count()
        self._start = now()
        self._is_video = self._path.suffix.lower() in VIDEO_SUFFIXES
        if self._is_video:
            self._cap = cv2.VideoCapture(str(self._path))
            fps = self._cap.get(cv2.CAP_PROP_FPS) or 0.0
            count = self._cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0.0
            if not self._cap.isOpened() or fps <= 0 or count <= 0:
                raise ValueError(f"cannot open video: {self._path}")
            self._duration = count / fps
        else:
            bgr = cv2.imread(str(self._path))
            if bgr is None:
                raise ValueError(f"cannot open image: {self._path}")
            self._image = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)

    def read(self) -> Frame:
        n = next(self._counter)
        captured_at = datetime.now(timezone.utc)
        if not self._is_video:
            return Frame(
                id=f"{self.key}-{n}", image=self._image.copy(),
                captured_at=captured_at, source_key=self.key,
            )
        t = (self._now() - self._start) % self._duration
        self._cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, bgr = self._cap.read()
        if not ok:  # seek landed past the last decodable frame; restart
            self._cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ok, bgr = self._cap.read()
            if not ok:
                raise RuntimeError(f"cannot read video: {self._path}")
        return Frame(
            id=f"{self.key}-{n}", image=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB),
            captured_at=captured_at, source_key=self.key, t=t,
        )
