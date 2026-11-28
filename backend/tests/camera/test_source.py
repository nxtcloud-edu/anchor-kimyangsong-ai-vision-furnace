from datetime import datetime, timezone

import cv2
import numpy as np

from app.camera.frame import Frame, crop
from app.camera.source import FileSource


def test_file_source_image_repeats(tmp_path):
    p = tmp_path / "a.png"
    cv2.imwrite(str(p), np.full((48, 64, 3), 7, dtype=np.uint8))
    s = FileSource(p, "cam")
    a, b = s.read(), s.read()
    assert (a.width, a.height) == (b.width, b.height) == (64, 48)
    assert a.id != b.id and a.source_key == "cam"
    assert a.image.shape == (48, 64, 3) and a.image.dtype == np.uint8


def test_file_source_converts_to_rgb(tmp_path):
    p = tmp_path / "a.png"
    bgr = np.zeros((4, 4, 3), dtype=np.uint8)
    bgr[..., 0] = 255  # blue in BGR
    cv2.imwrite(str(p), bgr)
    assert FileSource(p, "c").read().image[0, 0].tolist() == [0, 0, 255]


def test_file_source_video_uses_clock(tmp_path):
    p = tmp_path / "v.mp4"
    w = cv2.VideoWriter(str(p), cv2.VideoWriter_fourcc(*"mp4v"), 10, (64, 48))
    for i in range(20):  # 2.0 s
        w.write(np.full((48, 64, 3), i * 10, dtype=np.uint8))
    w.release()
    clock = {"t": 100.0}
    s = FileSource(p, "v", now=lambda: clock["t"])
    f0 = s.read()
    assert f0.t == 0.0
    clock["t"] = 100.5
    assert abs(s.read().t - 0.5) < 1e-6
    clock["t"] = 102.5  # wraps at duration 2.0
    assert abs(s.read().t - 0.5) < 0.05


def test_crop_clamps_and_sets_roi_of():
    f = Frame(id="f", image=np.zeros((48, 64, 3), dtype=np.uint8),
              captured_at=datetime.now(timezone.utc), source_key="k")
    roi = crop(f, (-5, 40, 10.2, 60), object_id=3)
    assert roi.roi_of == 3 and roi.source_key == "k"
    assert (roi.width, roi.height) == (11, 8)
    assert f.roi_of is None
