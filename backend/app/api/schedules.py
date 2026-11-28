from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import conflict, get_rt
from app.furnace.schedule import Schedule
from app.runtime import Runtime
from app.store.contenthub import BRANDS, ContentPreset, download_preset, search_presets

router = APIRouter(tags=["schedules"])
RUNNING_MSG = "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"
NOT_FOUND = "스케줄을 찾을 수 없습니다"


class FavoriteBody(BaseModel):
    favorite: bool


class ContentHubList(BaseModel):
    brands: list[str]
    presets: list[ContentPreset]


def _guard_running(rt: Runtime, id: int) -> None:
    state = rt.sim.state
    if state.schedule_id == id and state.status in ("running", "paused"):
        raise conflict(RUNNING_MSG)


@router.get("/schedules")
async def list_schedules(rt: Runtime = Depends(get_rt)) -> list[Schedule]:
    return rt.schedules.list()


@router.post("/schedules")
async def create_schedule(body: Schedule, rt: Runtime = Depends(get_rt)) -> Schedule:
    rt.touch()
    return rt.schedules.create(body.model_copy(update={"id": None}))


@router.get("/schedules/{id}")
async def get_schedule(id: int, rt: Runtime = Depends(get_rt)) -> Schedule:
    s = rt.schedules.get(id)
    if s is None:
        raise HTTPException(404, NOT_FOUND)
    return s


@router.put("/schedules/{id}")
async def update_schedule(id: int, body: Schedule, rt: Runtime = Depends(get_rt)) -> Schedule:
    rt.touch()
    _guard_running(rt, id)
    try:
        return rt.schedules.update(id, body)
    except KeyError:
        raise HTTPException(404, NOT_FOUND) from None


@router.delete("/schedules/{id}")
async def delete_schedule(id: int, rt: Runtime = Depends(get_rt)) -> dict[str, bool]:
    rt.touch()
    _guard_running(rt, id)
    try:
        rt.schedules.delete(id)
    except KeyError:
        raise HTTPException(404, NOT_FOUND) from None
    return {"ok": True}


@router.post("/schedules/{id}/favorite")
async def favorite(id: int, body: FavoriteBody, rt: Runtime = Depends(get_rt)) -> Schedule:
    rt.touch()
    try:
        return rt.schedules.set_favorite(id, body.favorite)
    except KeyError:
        raise HTTPException(404, NOT_FOUND) from None


@router.get("/contenthub")
async def contenthub(q: str = "", brand: str | None = None) -> ContentHubList:
    return ContentHubList(brands=BRANDS, presets=search_presets(q, brand))


@router.post("/contenthub/{id}/download")
async def download(id: str, rt: Runtime = Depends(get_rt)) -> Schedule:
    rt.touch()
    try:
        return download_preset(rt.schedules, id)
    except KeyError:
        raise HTTPException(404, "프리셋을 찾을 수 없습니다") from None
