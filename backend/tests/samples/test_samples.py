"""Demo samples in <repo>/samples: every fixture fits its source image and judges as its name says."""
from datetime import datetime, timezone
from pathlib import Path

import cv2
import pytest

from app.vision.calib import load_calib
from app.vision.contracts import (
    DetectionResult,
    FrameMeta,
    ModelInfo,
    StackHeightResult,
    out_of_frame_issues,
)
from app.vision.domain import judge_quality, judge_stack, summarize_detection
from app.vision.fixtures import FixtureStore

SAMPLES = Path(__file__).resolve().parents[3] / "samples"
STORE = FixtureStore(SAMPLES)
SCEN = {"tray_pre_sinter", "tray_post_sinter", "hand_in_chamber",
        "stack_ok", "stack_too_tall", "stack_off_seat"}
MODEL = ModelInfo(name="fixture", version="1")


def _meta(key: str) -> FrameMeta:
    img = cv2.imread(str(STORE.source_path(key)))
    assert img is not None, f"{key}: source image missing or unreadable"
    h, w = img.shape[:2]
    return FrameMeta(id=key, width=w, height=h, captured_at=datetime.now(timezone.utc))


def test_scenario_set():
    assert set(STORE.keys()) == SCEN


@pytest.mark.parametrize("key", sorted(SCEN))
def test_fixture_matches_source_and_contract(key):
    fx = STORE.get(key)
    assert fx.scenario == key
    meta = _meta(key)
    expected = (633, 607) if key == "tray_post_sinter" else (1280, 720)
    assert (meta.width, meta.height) == expected
    assert fx.detection is not None or fx.stack_height is not None
    if fx.detection is not None:
        res = DetectionResult(task="detection", model=MODEL, frame=meta, inference_ms=0,
                              output=fx.detection)
        assert out_of_frame_issues(res) == []
        ids = [o.id for o in fx.detection.objects]
        assert len(ids) == len(set(ids))
        for o in fx.detection.objects:
            assert 0.55 <= o.score <= 0.97
        by_id = {o.id: o for o in fx.detection.objects}
        for oid, q in fx.quality.items():  # quality entries refer to real prosthesis objects
            assert oid in by_id and by_id[oid].kind != "hand"
            assert q.target_object_id == oid
            x1, y1, x2, y2 = by_id[oid].bbox
            for d in q.defects:  # defect boxes are ROI-relative
                if d.bbox is not None:
                    assert 0 <= d.bbox[0] < d.bbox[2] <= x2 - x1
                    assert 0 <= d.bbox[1] < d.bbox[3] <= y2 - y1
    if fx.stack_height is not None:
        sh = fx.stack_height
        res = StackHeightResult(task="stack_height", model=MODEL, frame=meta, inference_ms=0,
                                output=sh)
        assert out_of_frame_issues(res) == []
        assert sorted(c.tier for c in sh.crucibles) == list(range(1, len(sh.crucibles) + 1))
        assert all(4 <= len(c.polygon) <= 8 for c in sh.crucibles)
        assert sh.in_view and sh.top_edge_y is not None
        by_tier = {c.tier: c for c in sh.crucibles}
        centroid_y = {t: sum(y for _, y in c.polygon) / len(c.polygon) for t, c in by_tier.items()}
        for t in range(2, len(by_tier) + 1):  # tier 1 is the bottom: lower tiers sit lower in the image
            assert centroid_y[t - 1] > centroid_y[t]
        top_tier = by_tier[max(by_tier)]
        assert sh.top_edge_y == min(y for _, y in top_tier.polygon)


def test_post_sinter_has_exactly_one_defect():
    fx = STORE.get("tray_post_sinter")
    verdicts = {i: judge_quality(q).verdict for i, q in fx.quality.items()}
    assert list(verdicts.values()).count("defect") == 1
    defect_id = next(i for i, v in verdicts.items() if v == "defect")
    assert "균열" in judge_quality(fx.quality[defect_id]).reasons


def test_tray_sinter_states():
    for key, sinter in (("tray_pre_sinter", "pre"), ("tray_post_sinter", "post")):
        objs = STORE.get(key).detection.objects
        assert objs and all(o.kind in ("single", "bridge") and o.sinter == sinter for o in objs)


def test_hand_scenario_alerts():
    fx = STORE.get("hand_in_chamber")
    assert summarize_detection(fx.detection).hand_alert
    hands = [o for o in fx.detection.objects if o.kind == "hand"]
    assert len(hands) == 1 and hands[0].score >= 0.9
    assert any(o.kind != "hand" for o in fx.detection.objects)


def test_tray_scenarios_do_not_alert():
    for k in ("tray_pre_sinter", "tray_post_sinter"):
        assert not summarize_detection(STORE.get(k).detection).hand_alert


@pytest.mark.parametrize("key,status", [("stack_ok", "ok"), ("stack_too_tall", "too_tall"),
                                        ("stack_off_seat", "off_seat")])
def test_stack_scenarios_judge_as_named(key, status):
    calib = load_calib(SAMPLES / "stack_calib.json")
    assert judge_stack(STORE.get(key).stack_height, calib).status == status
