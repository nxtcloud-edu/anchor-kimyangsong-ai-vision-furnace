from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_rt
from app.furnace.schedule import Schedule
from app.runtime import Runtime
from app.store.seeds import zirconia_profile
from app.store.settings import DeviceSettings

router = APIRouter(tags=["system"])


class Versions(BaseModel):
    hardware: str
    software: str
    firmware: str
    os: str


class DeviceInfo(BaseModel):
    model: str
    serial: str
    system_version: str
    cpu: str
    memory: str
    ip: str
    versions: Versions


class Network(BaseModel):
    ssid: str
    signal: int
    band: str | None = None
    secured: bool
    connected: bool = False


class ConnectBody(BaseModel):
    ssid: str
    password: str | None = None


class UpdateCheck(BaseModel):
    latest: bool
    message: str


class RegisterBody(BaseModel):
    email: str
    password: str
    alias: str
    location: str


DEVICE = DeviceInfo(
    model="AIVEX",
    serial="AVX-2026-0001",
    system_version="Raspberry Pi OS 12 (bookworm) (STM 2.36) (H/W 1.2)",
    cpu="ARM Cortex-A76 4 core 2.4 GHz",
    memory="4 GB",
    ip="192.168.0.50",
    versions=Versions(
        hardware="1.2", software="2.2.0", firmware="2.36", os="Raspberry Pi OS 12 (bookworm)"
    ),
)


@router.get("/system/device")
async def device() -> DeviceInfo:
    return DEVICE


@router.get("/system/networks")
async def networks(rt: Runtime = Depends(get_rt)) -> list[Network]:
    return [Network(**n) for n in rt.networks]


@router.post("/system/networks/rescan")
async def rescan(rt: Runtime = Depends(get_rt)) -> list[Network]:
    rt.touch()
    return [Network(**n) for n in rt.networks]


@router.post("/system/networks/connect")
async def connect(body: ConnectBody, rt: Runtime = Depends(get_rt)) -> list[Network]:
    rt.touch()
    if not any(n["ssid"] == body.ssid for n in rt.networks):
        raise HTTPException(404, "네트워크를 찾을 수 없습니다")
    for n in rt.networks:
        n["connected"] = n["ssid"] == body.ssid
    return [Network(**n) for n in rt.networks]


@router.post("/system/networks/disconnect")
async def disconnect(rt: Runtime = Depends(get_rt)) -> list[Network]:
    rt.touch()
    for n in rt.networks:
        n["connected"] = False
    return [Network(**n) for n in rt.networks]


@router.post("/system/update/check")
async def update_check(rt: Runtime = Depends(get_rt)) -> UpdateCheck:
    rt.touch()
    return UpdateCheck(latest=True, message="최신 상태입니다")


@router.post("/system/reset")
async def reset(rt: Runtime = Depends(get_rt)) -> dict[str, bool]:
    rt.touch()
    rt.sim.stop()
    rt.settings.update(DeviceSettings().model_dump())
    rt.apply_settings()
    return {"ok": True}


@router.post("/system/register")
async def register(body: RegisterBody, rt: Runtime = Depends(get_rt)) -> dict[str, bool]:
    rt.touch()  # the password is intentionally never stored
    rt.settings.update({"device_alias": body.alias, "install_location": body.location})
    return {"ok": True}


@router.post("/system/usb-import")
async def usb_import(rt: Runtime = Depends(get_rt)) -> Schedule:
    rt.touch()
    return rt.schedules.create(
        Schedule(name="USB 가져온 스케줄", folder="USB", stages=zirconia_profile(1500, 60, final_rate=8))
    )


@router.post("/camera/reconnect")
async def camera_reconnect(rt: Runtime = Depends(get_rt)) -> dict[str, bool]:
    rt.touch()
    rt.camera.reconnect()
    return {"ok": True}
