"""Judgement layer: all counting, alarms, verdicts and stack decisions live here."""
from math import hypot
from typing import Literal

from pydantic import BaseModel

from app.vision.calib import StackCalib
from app.vision.contracts import DetectionOutput, QualityOutput, SeatOffset, StackHeightOutput

COUNT_KEYS = ("single_pre", "single_post", "bridge_pre", "bridge_post", "hand")


class DetectionSummary(BaseModel):
    status: Literal["ok", "hand_alert", "empty"]
    counts: dict[str, int]
    hand_alert: bool
    title: str
    message: str


def summarize_detection(
    out: DetectionOutput, *, min_score: float = 0.5, hand_threshold: float = 0.6
) -> DetectionSummary:
    counts = {k: 0 for k in COUNT_KEYS}
    hand_alert = False
    for o in out.objects:
        if o.score < min_score:
            continue
        if o.kind == "hand":
            counts["hand"] += 1
            if o.score >= hand_threshold:
                hand_alert = True
        else:
            counts[f"{o.kind}_{o.sinter}"] += 1
    if hand_alert:
        return DetectionSummary(status="hand_alert", counts=counts, hand_alert=True,
                                title="경보 — 손 감지",
                                message="챔버 안에 손이 있습니다 — 안전을 확인하세요")
    if sum(counts.values()) == 0:
        return DetectionSummary(status="empty", counts=counts, hand_alert=False,
                                title="검출 없음", message="검출된 보철물이 없습니다")
    return DetectionSummary(status="ok", counts=counts, hand_alert=False, title="검출 완료",
                            message="보철물을 찾아 종류와 소성 상태를 구분했습니다")


DEFECT_LABELS = {"crack": "균열", "stain": "표면 흑점(오염)", "chip": "깨짐", "other": "기타 결함"}


class QualityVerdict(BaseModel):
    verdict: Literal["good", "defect"]
    defect_score: float
    reasons: list[str]
    title: str


def judge_quality(out: QualityOutput, *, threshold: float = 0.5, defect_min: float = 0.5) -> QualityVerdict:
    if out.defect_score >= threshold:
        reasons = list(dict.fromkeys(DEFECT_LABELS[d.type] for d in out.defects if d.score >= defect_min))
        if not reasons:
            reasons = [DEFECT_LABELS["other"]]
        return QualityVerdict(verdict="defect", defect_score=out.defect_score, reasons=reasons,
                              title="판정: 불량")
    return QualityVerdict(verdict="good", defect_score=out.defect_score,
                          reasons=["표면이 고르고 매끈함", "균열 · 흑점 없음"], title="판정: 양품")


class StackJudgement(BaseModel):
    status: Literal["ok", "too_tall", "off_seat", "unknown"]
    tiers: int
    over_px: float | None
    over_mm: float | None
    height_mm: float | None
    seat_offset: SeatOffset
    title: str
    message: str


def judge_stack(out: StackHeightOutput, calib: StackCalib) -> StackJudgement:
    def make(status, title, message, tiers=0, over_px=None, over_mm=None, height_mm=None):
        return StackJudgement(status=status, tiers=tiers, over_px=over_px, over_mm=over_mm,
                              height_mm=height_mm, seat_offset=out.seat_offset_px,
                              title=title, message=message)

    if not out.crucibles:
        return make("unknown", "도가니를 찾지 못했습니다", "카메라에 도가니가 보이도록 놓아 주세요")

    tiers = max(c.tier for c in out.crucibles)
    top_tier = max(out.crucibles, key=lambda c: c.tier)
    x_top = sum(p[0] for p in top_tier.polygon) / len(top_tier.polygon)
    top_y = out.top_edge_y
    if top_y is None and out.in_view:
        # Cannot measure height; never fall through to a passing verdict.
        return make("unknown", "도가니 상단을 찾지 못했습니다", "카메라에 도가니가 보이도록 놓아 주세요",
                    tiers=tiers)
    over_px = over_mm = height_mm = None
    if top_y is not None:
        over_px = round(calib.danger_y_at(x_top) - top_y)
        over_mm = over_px / calib.px_per_mm
        height_mm = (calib.seat_baseline_y - top_y) / calib.px_per_mm

    kw = dict(tiers=tiers, over_px=over_px, over_mm=over_mm, height_mm=height_mm)
    if not out.in_view or (over_px is not None and over_px > 0):
        return make("too_tall", "경보 — TOO TALL", "위험선을 넘었습니다 — 적층을 낮추세요", **kw)
    if hypot(out.seat_offset_px.u, out.seat_offset_px.v) > calib.seat_tolerance_px:
        return make("off_seat", "경보 — 위치 이탈", "도가니가 받침에서 벗어났습니다 — 다시 올리세요", **kw)
    return make("ok", "정상", "도가니가 받침에 바르게 놓였습니다", **kw)
