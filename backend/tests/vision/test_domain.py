import pytest

from app.vision.calib import StackCalib
from app.vision.contracts import (
    Crucible, DetectedObject, DetectionOutput, Defect, QualityOutput, SeatOffset, StackHeightOutput,
)
from app.vision.domain import judge_quality, judge_stack, summarize_detection

CAL = StackCalib(calib_version="t", danger_line=[(0, 200), (1280, 200)], px_per_mm=0.6,
                 seat_center=(640, 600), seat_tolerance_px=6.0, seat_baseline_y=610)


def det(*items):
    return DetectionOutput(objects=[
        DetectedObject(id=i, kind=k, sinter=s, bbox=(10, 10, 50, 50), score=sc)
        for i, (k, s, sc) in enumerate(items)])


def stack(top, u, v, tiers, in_view=True):
    crucibles = []
    for t in range(1, tiers + 1):
        y1 = (top if top is not None else 0) + (tiers - t) * 100
        crucibles.append(Crucible(tier=t, polygon=[(600, y1), (680, y1), (680, y1 + 90), (600, y1 + 90)],
                                  score=0.9))
    return StackHeightOutput(crucibles=crucibles, top_edge_y=top, seat_offset_px=SeatOffset(u=u, v=v),
                             in_view=in_view)


def test_detection_counts_and_ok():
    s = summarize_detection(det(("single", "pre", .9), ("single", "pre", .8), ("bridge", "pre", .87), ("single", "pre", .3)))
    assert s.counts == {"single_pre": 2, "single_post": 0, "bridge_pre": 1, "bridge_post": 0, "hand": 0}
    assert (s.status, s.title) == ("ok", "검출 완료")
    assert s.message == "보철물을 찾아 종류와 소성 상태를 구분했습니다"


def test_hand_alert():
    s = summarize_detection(det(("single", "pre", .9), ("hand", None, .95)))
    assert s.hand_alert and s.status == "hand_alert" and s.title == "경보 — 손 감지"
    assert s.message == "챔버 안에 손이 있습니다 — 안전을 확인하세요"


def test_weak_hand_is_not_alert():
    assert not summarize_detection(det(("hand", None, .55))).hand_alert


def test_empty():
    assert summarize_detection(DetectionOutput(objects=[])).status == "empty"


def test_quality_defect_reasons():
    v = judge_quality(QualityOutput(target_object_id=0, defect_score=.88, defects=[
        Defect(type="crack", score=.86, bbox=None), Defect(type="stain", score=.41, bbox=None)]))
    assert (v.verdict, v.title, v.reasons) == ("defect", "판정: 불량", ["균열"])


def test_quality_good():
    v = judge_quality(QualityOutput(target_object_id=0, defect_score=.1, defects=[]))
    assert (v.verdict, v.title, v.reasons) == ("good", "판정: 양품", ["표면이 고르고 매끈함", "균열 · 흑점 없음"])


def test_stack_ok():
    j = judge_stack(stack(top=215, u=2.3, v=1.7, tiers=2), CAL)
    assert (j.status, j.tiers, j.over_px) == ("ok", 2, -15)
    assert j.height_mm == pytest.approx((610 - 215) / 0.6)
    assert (j.title, j.message) == ("정상", "도가니가 받침에 바르게 놓였습니다")


def test_stack_too_tall():
    j = judge_stack(stack(top=126, u=1, v=1, tiers=3), CAL)
    assert j.status == "too_tall" and j.over_px == 74 and j.over_mm == pytest.approx(74 / 0.6)
    assert j.message == "위험선을 넘었습니다 — 적층을 낮추세요"
    assert j.title == "경보 — TOO TALL"


def test_out_of_view_is_too_tall():
    assert judge_stack(stack(top=None, u=0, v=0, tiers=2, in_view=False), CAL).status == "too_tall"


def test_stack_off_seat():
    j = judge_stack(stack(top=362, u=8.7, v=15.1, tiers=1), CAL)
    assert j.status == "off_seat" and j.title == "경보 — 위치 이탈"
    assert j.message == "도가니가 받침에서 벗어났습니다 — 다시 올리세요"


def test_too_tall_wins_over_off_seat():
    assert judge_stack(stack(top=100, u=20, v=20, tiers=3), CAL).status == "too_tall"


def test_no_crucible_is_unknown():
    j = judge_stack(StackHeightOutput(crucibles=[], top_edge_y=None,
                    seat_offset_px=SeatOffset(u=0, v=0), in_view=True), CAL)
    assert j.status == "unknown" and j.title == "도가니를 찾지 못했습니다"


def test_danger_line_interpolates():
    c = CAL.model_copy(update={"danger_line": [(0, 100), (100, 200)]})
    assert c.danger_y_at(50) == 150 and c.danger_y_at(-10) == 100 and c.danger_y_at(500) == 200


def test_missing_top_edge_in_view_is_unknown():
    j = judge_stack(stack(top=None, u=0, v=0, tiers=2, in_view=True), CAL)
    assert j.status == "unknown" and j.title == "도가니 상단을 찾지 못했습니다"
    assert j.message == "카메라에 도가니가 보이도록 놓아 주세요"


def test_defect_without_qualifying_defects_falls_back():
    for defects in ([], [Defect(type="stain", score=.2, bbox=None)]):
        v = judge_quality(QualityOutput(target_object_id=0, defect_score=.9, defects=defects))
        assert v.verdict == "defect" and v.reasons == ["기타 결함"]


def test_defect_reasons_deduplicated_in_order():
    v = judge_quality(QualityOutput(target_object_id=0, defect_score=.9, defects=[
        Defect(type="crack", score=.9, bbox=None), Defect(type="chip", score=.8, bbox=None),
        Defect(type="crack", score=.7, bbox=None)]))
    assert v.reasons == ["균열", "깨짐"]
