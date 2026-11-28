from app.furnace.simulator import FurnaceState
from app.safety.interlock import check_lift, check_schedule_start
from app.store.settings import DeviceSettings
from app.vision.contracts import SeatOffset
from app.vision.domain import StackJudgement


def idle_state(temp=25.0, status="idle"):
    return FurnaceState(status=status, temp_c=temp)


def judgement(status):
    return StackJudgement(status=status, tiers=2, over_px=None, over_mm=None, height_mm=None,
                          seat_offset=SeatOffset(u=0, v=0), title="t", message=f"msg-{status}")


def test_lift_blocked_by_hand():
    d = check_lift("up", idle_state(), DeviceSettings(), True)
    assert not d.allowed and d.reason == "손이 감지되어 리프트를 움직일 수 없습니다"


def test_lift_down_blocked_when_hot():
    d = check_lift("down", idle_state(temp=600), DeviceSettings(), False)
    assert d.reason == "온도가 400°C 이하로 내려가야 트레이를 내릴 수 있습니다"


def test_lift_down_ok_when_cool_and_up_ok_when_hot():
    assert check_lift("down", idle_state(temp=300), DeviceSettings(), False).allowed
    assert check_lift("up", idle_state(temp=900), DeviceSettings(), False).allowed


def test_lift_stop_always_allowed():
    assert check_lift("stop", idle_state(temp=1500), DeviceSettings(), True).allowed


def test_start_blocked_by_too_tall_and_off_seat():
    d = check_schedule_start(idle_state(), judgement("too_tall"))
    assert not d.allowed and d.reason == "msg-too_tall"
    assert check_schedule_start(idle_state(), judgement("off_seat")).reason == "msg-off_seat"


def test_start_blocked_when_running():
    for st in ("running", "paused"):
        d = check_schedule_start(idle_state(status=st), judgement("ok"))
        assert d.reason == "이미 실행 중인 스케줄이 있습니다"


def test_start_ok_and_without_stack_has_notice():
    assert check_schedule_start(idle_state(), judgement("ok")).allowed
    d = check_schedule_start(idle_state(), None)
    assert d.allowed and d.notice == "적층 높이를 아직 확인하지 않았습니다"


def test_start_refused_with_korean_reason_in_special_modes():
    reasons = {
        "night": "나이트모드 실행 중입니다 — 정지 후 시작하세요",
        "cleaning": "가마청소 실행 중입니다 — 정지 후 시작하세요",
        "vacuum_test": "진공 테스트 실행 중입니다 — 정지 후 시작하세요",
    }
    for status, reason in reasons.items():
        d = check_schedule_start(idle_state(status=status), judgement("ok"))
        assert not d.allowed and d.reason == reason


def test_start_with_unknown_stack_allowed_with_notice():
    d = check_schedule_start(idle_state(), judgement("unknown"))
    assert d.allowed and d.notice == "적층 높이를 확인할 수 없습니다"
