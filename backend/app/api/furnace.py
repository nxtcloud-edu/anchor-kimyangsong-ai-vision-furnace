from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import busy_conflict, conflict, get_rt
from app.furnace.simulator import FurnaceState
from app.runtime import Runtime
from app.safety.interlock import check_lift, check_schedule_start
from fastapi import HTTPException

router = APIRouter(prefix="/furnace", tags=["furnace"])


class StartBody(BaseModel):
    schedule_id: int


class StartResponse(BaseModel):
    state: FurnaceState
    notice: str | None = None


class LiftBody(BaseModel):
    action: Literal["up", "down", "stop"]


@router.get("/state")
async def get_state(rt: Runtime = Depends(get_rt)) -> FurnaceState:
    return rt.sim.state


@router.post("/start")
async def start(body: StartBody, rt: Runtime = Depends(get_rt)) -> StartResponse:
    rt.touch()
    schedule = rt.schedules.get(body.schedule_id)
    if schedule is None:
        raise HTTPException(404, "스케줄을 찾을 수 없습니다")
    stack = rt.vision.latest.get("stack_height")
    decision = check_schedule_start(rt.sim.state, stack.judgement if stack else None)
    if not decision.allowed:
        raise conflict(decision.reason)
    try:
        rt.sim.start(schedule)
    except ValueError as exc:
        raise busy_conflict(exc) from exc
    return StartResponse(state=rt.sim.state, notice=decision.notice)


def _simple(name: str):
    async def handler(rt: Runtime = Depends(get_rt)) -> FurnaceState:
        rt.touch()
        getattr(rt.sim, name)()
        return rt.sim.state

    handler.__name__ = name
    router.post(f"/{name}")(handler)


for _name in ("pause", "resume", "stop"):
    _simple(_name)


@router.post("/lift")
async def lift(body: LiftBody, rt: Runtime = Depends(get_rt)) -> FurnaceState:
    rt.touch()
    decision = check_lift(body.action, rt.sim.state, rt.settings.get(), rt.vision.hand_alert)
    if not decision.allowed:
        raise conflict(decision.reason)
    rt.sim.lift(body.action)
    return rt.sim.state


def _special(path: str, call):
    async def handler(rt: Runtime = Depends(get_rt)) -> FurnaceState:
        rt.touch()
        try:
            call(rt)
        except ValueError as exc:
            raise busy_conflict(exc) from exc
        return rt.sim.state

    handler.__name__ = path.replace("/", "_")
    router.post(f"/{path}/start")(handler)


_special("cleaning", lambda rt: rt.sim.start_cleaning())
_special("night", lambda rt: rt.sim.start_night(rt.settings.get().night_hold_c))
_special("vacuum", lambda rt: rt.sim.start_vacuum_test())
