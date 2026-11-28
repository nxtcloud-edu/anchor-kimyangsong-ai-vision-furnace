from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
import pytest

from app.camera.frame import Frame
from app.vision.fixtures import FixtureStore

MINI = Path(__file__).parent.parent / "fixtures" / "mini"


@pytest.fixture
def store() -> FixtureStore:
    return FixtureStore(MINI)


def frame_for(store: FixtureStore, key: str) -> Frame:
    bgr = cv2.imread(str(store.source_path(key)))
    return Frame(
        id=f"f-{key}", image=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB),
        captured_at=datetime.now(timezone.utc), source_key=key,
    )


def blank_frame(key: str | None = None, w: int = 64, h: int = 48) -> Frame:
    return Frame(
        id="blank", image=np.zeros((h, w, 3), dtype=np.uint8),
        captured_at=datetime.now(timezone.utc), source_key=key,
    )
