"""Safety interlocks: pure decisions about lift moves and schedule starts."""
from typing import Literal

from pydantic import BaseModel

from app.furnace.simulator import BUSY_REASONS, FurnaceState
from app.store.settings import DeviceSettings
from app.vision.domain import StackJudgement


class Decision(BaseModel):
    allowed: bool
    reason: str | None = None
    notice: str | None = None


def check_lift(
    action: Literal["up", "down", "stop"],
    state: FurnaceState,
    settings: DeviceSettings,
    hand_alert: bool,
) -> Decision:
    if action == "stop":
        return Decision(allowed=True)
    if hand_alert:
        return Decision(allowed=False, reason="손이 감지되어 리프트를 움직일 수 없습니다")
    if action == "down" and state.temp_c > settings.tray_limit_c:
        return Decision(
            allowed=False,
            reason=f"온도가 {settings.tray_limit_c}°C 이하로 내려가야 트레이를 내릴 수 있습니다",
        )
    return Decision(allowed=True)


def check_schedule_start(state: FurnaceState, stack: StackJudgement | None) -> Decision:
    if state.status in BUSY_REASONS:
        return Decision(allowed=False, reason=BUSY_REASONS[state.status])
    if stack is not None and stack.status in ("too_tall", "off_seat"):
        return Decision(allowed=False, reason=stack.message)
    if stack is None:
        return Decision(allowed=True, notice="적층 높이를 아직 확인하지 않았습니다")
    if stack.status == "unknown":
        return Decision(allowed=True, notice="적층 높이를 확인할 수 없습니다")
    return Decision(allowed=True)
