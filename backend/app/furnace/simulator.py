"""소성로 시뮬레이터. 단계 전환은 setpoint 기준이고 측정 온도는 1차 지연으로 따라간다."""

import math
import random
from typing import Literal

from pydantic import BaseModel

from .schedule import Schedule, Stage, ramp_rate, total_minutes

Status = Literal["idle", "running", "paused", "stopped", "done", "cleaning", "night", "vacuum_test"]
LiftState = Literal["up", "down", "moving_up", "moving_down"]

SUBSTEP_S = 10.0
HISTORY_EVERY_S = 60.0
HISTORY_MAX = 1000
CLEAN_RATE_C_PER_MIN = 20.0
VACUUM_TARGET_PCT = 98.0
_EPS = 1e-9

# Korean reasons for refusing a new run while the furnace is busy (shown to the user as-is).
BUSY_REASONS: dict[str, str] = {
    "running": "이미 실행 중인 스케줄이 있습니다",
    "paused": "이미 실행 중인 스케줄이 있습니다",
    "cleaning": "가마청소 실행 중입니다 — 정지 후 시작하세요",
    "night": "나이트모드 실행 중입니다 — 정지 후 시작하세요",
    "vacuum_test": "진공 테스트 실행 중입니다 — 정지 후 시작하세요",
}


class FurnaceBusyError(ValueError):
    """The furnace is already running something; the message is the Korean reason."""

    def __init__(self, status: str) -> None:
        self.status = status
        super().__init__(BUSY_REASONS[status])


class FurnaceState(BaseModel):
    status: Status = "idle"
    schedule_id: int | None = None
    schedule_name: str = ""
    stage_index: int = -1
    stage_name: str = ""
    next_stage_name: str | None = None
    stage_target_c: float | None = None
    stage_rate: float | None = None
    stage_hold_s: float = 0
    temp_c: float = 25.0
    setpoint_c: float = 25.0
    elapsed_s: float = 0
    total_s: float = 0
    remaining_s: float = 0
    progress: float = 0
    lift: LiftState = "up"
    vacuum_pct: float = 0
    history: list[tuple[float, float]] = []


class FurnaceSimulator:
    def __init__(
        self,
        *,
        ambient_c: float = 25.0,
        rng: random.Random | None = None,
        noise_c: float = 0.5,
        tau_s: float = 30.0,
        lift_travel_s: float = 3.0,
    ) -> None:
        self._ambient = ambient_c
        self._rng = rng or random.Random()
        self._noise = noise_c
        self._tau = tau_s
        self._travel = lift_travel_s

        self._status: Status = "idle"
        self._raw_temp = ambient_c  # 보정 전 측정값 (노이즈 제외)
        self._noise_now = 0.0  # 표시값에만 더하는 측정 노이즈
        self._just_finished = False
        self._pending_clear = False
        self._setpoint = ambient_c
        self._offset = 0.0
        self._idle_temp = 300.0
        self._night_c = ambient_c

        self._schedule: Schedule | None = None
        self._stages: list[Stage] = []
        self._idx = -1
        self._phase: Literal["ramp", "hold"] = "ramp"
        self._hold_left = 0.0
        self._active = False  # 단계 커서가 진행 중인가
        self._elapsed = 0.0
        self._total_s = 0.0
        self._next_hist = 0.0
        self._history: list[tuple[float, float]] = []

        self._lift_pos = 1.0  # 1=위, 0=아래
        self._lift_dir = 0  # +1 올림, -1 내림, 0 정지
        self._vacuum = 0.0
        self._vac_duration = 0.0
        self._vac_elapsed = 0.0

        self._state = FurnaceState()
        self._sync()

    # ---- 조회 ----
    @property
    def state(self) -> FurnaceState:
        return self._state

    def _display_temp(self) -> float:
        return self._raw_temp + self._offset + self._noise_now

    def _remaining_s(self) -> float:
        """현재 커서와 setpoint에서 남은 스케줄 시간(초)."""
        if not self._active:
            return 0.0
        st = self._stages[self._idx]
        temp = self._setpoint
        total = 0.0
        if self._phase == "ramp":
            rate = ramp_rate(st) or 1
            total += abs(st.target_c - temp) / rate * 60 + st.hold_min * 60
            temp = st.target_c
        else:
            total += self._hold_left
        rest = self._stages[self._idx + 1 :]
        return total + total_minutes(rest, temp) * 60

    def _lift_label(self) -> LiftState:
        if self._lift_dir > 0:
            return "moving_up"
        if self._lift_dir < 0:
            return "moving_down"
        return "up" if self._lift_pos >= 0.5 else "down"

    def _sync(self) -> None:
        stage = self._stages[self._idx] if 0 <= self._idx < len(self._stages) else None
        nxt = self._stages[self._idx + 1].name if stage and self._idx + 1 < len(self._stages) else None
        if self._active:
            remaining = self._remaining_s()
            total = self._elapsed + remaining
        elif self._status == "done":
            remaining, total = 0.0, self._elapsed
        elif self._status == "stopped":
            total = self._total_s
            remaining = max(0.0, total - self._elapsed)
        else:
            remaining, total = 0.0, 0.0
        self._state = FurnaceState(
            status=self._status,
            schedule_id=self._schedule.id if self._schedule else None,
            schedule_name=self._schedule.name if self._schedule else "",
            stage_index=self._idx if stage else -1,
            stage_name=stage.name if stage else "",
            next_stage_name=nxt,
            stage_target_c=stage.target_c if stage else None,
            stage_rate=stage.rate_c_per_min if stage else None,
            stage_hold_s=stage.hold_min * 60 if stage else 0,
            temp_c=self._display_temp(),
            setpoint_c=self._setpoint,
            elapsed_s=self._vac_elapsed if self._status == "vacuum_test" else self._elapsed,
            total_s=total,
            remaining_s=remaining,
            progress=1.0 if self._status == "done" else (
                min(1.0, self._elapsed / total) if total > 0 else 0.0
            ),
            lift=self._lift_label(),
            vacuum_pct=self._vacuum,
            history=list(self._history),
        )

    # ---- 스케줄 제어 ----
    def _require_free(self) -> None:
        if self._status in BUSY_REASONS:
            raise FurnaceBusyError(self._status)

    def _begin(self, stages: list[Stage], schedule: Schedule | None, status: Status) -> None:
        self._schedule = schedule
        self._stages = stages
        self._elapsed = 0.0
        self._total_s = total_minutes(stages, self._setpoint) * 60
        self._history = [(0.0, self._display_temp())]
        self._next_hist = HISTORY_EVERY_S
        self._active = bool(stages)
        self._status = status
        self._enter_stage(0)
        self._sync()

    def start(self, schedule: Schedule) -> None:
        self._require_free()
        self._begin(list(schedule.stages), schedule, "running")

    def pause(self) -> None:
        if self._status == "running":
            self._status = "paused"
            self._sync()

    def resume(self) -> None:
        if self._status == "paused":
            self._status = "running"
            self._sync()

    def stop(self) -> None:
        if self._status in ("running", "paused"):
            self._status = "stopped"
        elif self._status in ("cleaning", "night", "vacuum_test"):
            self._clear_special()
            self._status = "idle"
        else:
            return
        self._active = False
        self._setpoint = self._ambient
        self._sync()

    def skip_stage(self) -> None:
        if self._status != "running":
            return
        if self._idx + 1 < len(self._stages):
            self._enter_stage(self._idx + 1)
        else:
            self._finish()
            self._flush_finish()
        self._sync()

    # ---- 특수 운전 ----
    def start_cleaning(self, target_c: float = 600, hold_min: float = 30) -> None:
        self._require_free()
        stage = Stage(
            name="클리닝", kind="heat", target_c=target_c,
            rate_c_per_min=CLEAN_RATE_C_PER_MIN, hold_min=hold_min,
        )
        self._begin([stage], None, "cleaning")

    def start_night(self, hold_c: float) -> None:
        self._require_free()
        self._clear_special()
        self._status = "night"
        self._night_c = hold_c
        self._setpoint = hold_c
        self._sync()

    def start_vacuum_test(self, duration_s: float = 60) -> None:
        self._require_free()
        self._clear_special()
        self._status = "vacuum_test"
        self._vac_duration = max(duration_s, _EPS)
        self._vac_elapsed = 0.0
        self._vacuum = 0.0
        self._sync()

    def _clear_special(self) -> None:
        self._schedule = None
        self._stages = []
        self._idx = -1
        self._active = False
        self._elapsed = 0.0
        self._total_s = 0.0
        self._vacuum = 0.0

    # ---- 장치·설정 ----
    def lift(self, action: Literal["up", "down", "stop"]) -> None:
        self._lift_dir = {"up": 1, "down": -1, "stop": 0}[action]
        if action == "up" and self._lift_pos >= 1 - _EPS:
            self._lift_dir = 0
        if action == "down" and self._lift_pos <= _EPS:
            self._lift_dir = 0
        self._sync()

    def set_temp_offset(self, c: float) -> None:
        self._offset = c
        self._sync()

    def set_idle_temp(self, c: float) -> None:
        self._idle_temp = c
        if self._status == "done":
            self._setpoint = c
        self._sync()

    # ---- 단계 커서 ----
    def _enter_stage(self, i: int) -> None:
        self._idx = i
        if i >= len(self._stages):
            return
        st = self._stages[i]
        if ramp_rate(st) is None:
            self._phase = "hold"
            self._hold_left = st.hold_min * 60
        else:
            self._phase = "ramp"

    def _advance(self, dt: float) -> float:
        """setpoint를 dt초만큼 진행하고 실제 소비한 시간을 돌려준다. 단계 경계를 넘어 남은 시간을 이어 쓴다."""
        used = 0.0
        while self._active and dt - used > _EPS:
            left = dt - used
            st = self._stages[self._idx]
            if self._phase == "ramp":
                rate = (ramp_rate(st) or 0) / 60
                need = abs(st.target_c - self._setpoint) / rate
                if need <= left:
                    used += need
                    self._setpoint = st.target_c
                    self._phase = "hold"
                    self._hold_left = st.hold_min * 60
                else:
                    direction = 1 if st.target_c > self._setpoint else -1
                    self._setpoint += direction * rate * left
                    used = dt
            else:
                if self._hold_left <= left:
                    used += self._hold_left
                    self._hold_left = 0.0
                    if self._idx + 1 < len(self._stages):
                        self._enter_stage(self._idx + 1)
                    else:
                        self._finish()
                else:
                    self._hold_left -= left
                    used = dt
        return used

    def _finish(self) -> None:
        self._active = False
        self._just_finished = True
        if self._status == "cleaning":
            self._pending_clear = True
            self._status = "idle"
            self._setpoint = self._ambient
        else:
            self._status = "done"
            self._setpoint = self._idle_temp

    def _flush_finish(self) -> None:
        """종료 시점의 마지막 history 점을 남기고, 클리닝이면 정리한다."""
        if not self._just_finished:
            return
        self._just_finished = False
        if not self._history or abs(self._history[-1][0] - self._elapsed) > _EPS:
            self._history.append((self._elapsed, self._display_temp()))
        self._trim_history()
        if self._pending_clear:
            self._pending_clear = False
            self._clear_special()

    def _trim_history(self) -> None:
        if len(self._history) > HISTORY_MAX:
            del self._history[: len(self._history) - HISTORY_MAX]

    # ---- 시간 진행 ----
    def step(self, dt_s: float) -> None:
        remaining = max(0.0, dt_s)
        while remaining > _EPS:
            h = min(SUBSTEP_S, remaining)
            remaining -= h
            self._substep(h)
        self._sync()

    def _substep(self, h: float) -> None:
        was_running = self._status in ("running", "cleaning")
        if was_running:
            self._elapsed += self._advance(h)
        elif self._status == "vacuum_test":
            self._vac_elapsed += h
            if self._vac_elapsed >= self._vac_duration - _EPS:
                self._vacuum = 0.0
                self._status = "idle"
            else:
                self._vacuum = VACUUM_TARGET_PCT * self._vac_elapsed / self._vac_duration

        self._follow(h)
        self._move_lift(h)

        if was_running:
            while self._elapsed >= self._next_hist - _EPS:
                self._history.append((self._next_hist, self._display_temp()))
                self._next_hist += HISTORY_EVERY_S
            self._trim_history()
        self._flush_finish()

    def _follow(self, h: float) -> None:
        self._raw_temp += (self._setpoint - self._raw_temp) * (1 - math.exp(-h / self._tau))
        # 노이즈는 표시값에만 더한다. 스텝 크기와 무관하게 표준편차가 noise_c로 일정하다.
        self._noise_now = self._rng.gauss(0, self._noise) if self._noise > 0 else 0.0

    def _move_lift(self, h: float) -> None:
        if self._lift_dir == 0:
            return
        self._lift_pos += self._lift_dir * h / self._travel
        if self._lift_pos >= 1 - _EPS:
            self._lift_pos, self._lift_dir = 1.0, 0
        elif self._lift_pos <= _EPS:
            self._lift_pos, self._lift_dir = 0.0, 0
