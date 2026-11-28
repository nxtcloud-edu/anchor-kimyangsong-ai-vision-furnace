import asyncio
import contextlib
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from app.api.deps import get_rt
from app.furnace.simulator import FurnaceState
from app.runtime import Runtime
from app.vision.service import VisionEvent

router = APIRouter()


class HandData(BaseModel):
    hand: bool


class HelloData(BaseModel):
    hand: bool
    speed: float


class FurnaceMsg(BaseModel):
    type: Literal["furnace"] = "furnace"
    data: FurnaceState


class VisionMsg(BaseModel):
    type: Literal["vision"] = "vision"
    data: VisionEvent


class AlarmMsg(BaseModel):
    type: Literal["alarm"] = "alarm"
    data: HandData


class ScenarioData(BaseModel):
    name: str


class ScenarioMsg(BaseModel):
    """Demo scenario switched: vision results of the previous scene are stale."""

    type: Literal["scenario"] = "scenario"
    data: ScenarioData


class HelloMsg(BaseModel):
    type: Literal["hello"] = "hello"
    data: HelloData


WsMessage = Annotated[
    FurnaceMsg | VisionMsg | AlarmMsg | HelloMsg | ScenarioMsg, Field(discriminator="type")
]


@router.get("/api/ws-schema", tags=["ws"])
async def ws_schema(rt: Runtime = Depends(get_rt)) -> WsMessage:
    """Exposes the WebSocket message union for client type generation."""
    return HelloMsg(data=HelloData(hand=rt.vision.hand_alert, speed=rt.speed))


@router.websocket("/ws")
async def ws(websocket: WebSocket) -> None:
    rt: Runtime = websocket.app.state.runtime
    await websocket.accept()
    conn = rt.hub.register()
    queue = conn[1]
    try:
        await websocket.send_json({"type": "hello", "data": {"hand": rt.vision.hand_alert, "speed": rt.speed}})

        async def sender() -> None:
            while True:
                await websocket.send_json(await queue.get())

        async def receiver() -> None:
            while True:
                await websocket.receive_text()

        tasks = [asyncio.create_task(sender()), asyncio.create_task(receiver())]
        done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for t in pending:
            t.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await t
        for t in done:
            exc = t.exception()
            if exc and not isinstance(exc, WebSocketDisconnect):
                raise exc
    except WebSocketDisconnect:
        pass
    finally:
        rt.hub.unregister(conn)
