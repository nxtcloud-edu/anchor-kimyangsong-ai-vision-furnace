import pytest

from app.vision.adapters.yolo_mapping import YOLO_CLASSES, detections_from_yolo


def test_yolo_rows_map_to_contract():
    out = detections_from_yolo([("bridge_post", .8, (1, 2, 30, 40)), ("hand", .9, (0, 0, 5, 5))])
    assert [(o.id, o.kind, o.sinter) for o in out.objects] == [(0, "bridge", "post"), (1, "hand", None)]


def test_unknown_yolo_class():
    with pytest.raises(ValueError, match="unknown YOLO class: cat"):
        detections_from_yolo([("cat", .9, (0, 0, 1, 1))])


def test_all_classes_mapped():
    assert set(YOLO_CLASSES) == {"single_pre", "single_post", "bridge_pre", "bridge_post", "hand"}
