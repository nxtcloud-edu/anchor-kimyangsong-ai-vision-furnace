from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_rt
from app.runtime import Runtime


def require_demo(rt: Runtime = Depends(get_rt)) -> None:
    if not rt.config.demo_panel:
        raise HTTPException(404, "Not Found")


router = APIRouter(prefix="/demo", tags=["demo"], dependencies=[Depends(require_demo)])


class ScenarioBody(BaseModel):
    name: str


class SpeedBody(BaseModel):
    factor: float


@router.get("/scenarios")
async def scenarios(rt: Runtime = Depends(get_rt)) -> list[str]:
    return rt.demo.scenarios()


@router.post("/scenario")
async def scenario(body: ScenarioBody, rt: Runtime = Depends(get_rt)) -> dict[str, str]:
    rt.touch()
    try:
        rt.demo.set_scenario(body.name)
    except ValueError as exc:
        raise HTTPException(404, "알 수 없는 시나리오입니다") from exc
    # Clients drop their vision results for the old scene and rerun the shown mode.
    rt.hub.publish({"type": "scenario", "data": {"name": body.name}})
    return {"scenario": body.name}


@router.post("/speed")
async def speed(body: SpeedBody, rt: Runtime = Depends(get_rt)) -> dict[str, float]:
    rt.touch()
    try:
        rt.demo.set_speed(body.factor)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return {"speed": rt.speed}


@router.post("/skip-stage")
async def skip_stage(rt: Runtime = Depends(get_rt)) -> dict[str, bool]:
    rt.touch()
    rt.demo.skip()
    return {"ok": True}
