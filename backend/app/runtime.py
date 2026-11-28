"""Runtime: owns the simulator, stores, vision, camera, demo controller and the WebSocket hub."""
import asyncio
import contextlib
import logging
import threading
import time
from collections.abc import Callable

from app.camera.manager import CameraManager
from app.config import AppConfig
from app.demo import DemoController
from app.furnace.simulator import FurnaceSimulator
from app.safety.interlock import check_lift
from app.store.db import init_db, make_engine
from app.store.schedules import ScheduleRepo
from app.store.settings import SettingsRepo
from app.vision.calib import load_calib
from app.vision.fixtures import FixtureStore
from app.vision.registry import build_models
from app.vision.service import VisionService

log = logging.getLogger(__name__)


class Hub:
    """Thread-safe fan-out: each connection registers its loop and queue."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._conns: list[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = []

    def register(self) -> tuple[asyncio.AbstractEventLoop, asyncio.Queue]:
        conn = (asyncio.get_running_loop(), asyncio.Queue())
        with self._lock:
            self._conns.append(conn)
        return conn

    def unregister(self, conn) -> None:
        with self._lock:
            if conn in self._conns:
                self._conns.remove(conn)

    def __len__(self) -> int:
        return len(self._conns)

    def publish(self, msg: dict) -> None:
        with self._lock:
            conns = list(self._conns)
        for loop, queue in conns:
            try:
                loop.call_soon_threadsafe(queue.put_nowait, msg)
            except RuntimeError:  # loop already closed
                self.unregister((loop, queue))


class Runtime:
    def __init__(self, config: AppConfig, now: Callable[[], float] = time.monotonic) -> None:
        self.config = config
        self.now = now
        self.speed: float = 1.0
        self.hub = Hub()
        self.engine = make_engine(config.db_url)
        init_db(self.engine)
        self.schedules = ScheduleRepo(self.engine)
        self.settings = SettingsRepo(self.engine)
        self.sim = FurnaceSimulator()
        self.apply_settings()

        store = FixtureStore(config.samples_dir)
        self.camera = CameraManager(store, config.samples_dir)
        self.vision = VisionService(
            build_models(config.vision, store), self.camera,
            load_calib(config.calib_path), self._broadcast,
            on_hand_change=self._on_hand_change,
        )
        self.demo = DemoController(self.camera, self.vision, self._set_speed, self.sim.skip_stage)
        self._last_touch = now()
        self._last_tick = now()
        self._safe_fired = False
        self.networks = default_networks()

    async def _broadcast(self, msg: dict) -> None:
        self.hub.publish(msg)

    def _on_hand_change(self, hand: bool) -> None:
        """A hand just appeared: halt a tray that is already travelling (interlocks only gate new moves)."""
        if hand and self.sim.state.lift in ("moving_up", "moving_down"):
            self.sim.lift("stop")
            self.hub.publish({"type": "furnace", "data": self.sim.state.model_dump(mode="json")})

    def _set_speed(self, factor: float) -> None:
        self.speed = factor

    def apply_settings(self) -> None:
        s = self.settings.get()
        self.sim.set_temp_offset(s.temp_offset_c)
        self.sim.set_idle_temp(s.idle_temp_c)

    def touch(self) -> None:
        self._last_touch = self.now()
        self._safe_fired = False

    def tick(self, real_dt: float) -> None:
        self.sim.step(real_dt * self.speed)
        self._safe_mode_check()
        self.hub.publish({"type": "furnace", "data": self.sim.state.model_dump(mode="json")})

    def _safe_mode_check(self) -> None:
        settings = self.settings.get()
        sm = settings.safe_mode
        if not sm.enabled or self._safe_fired or self.sim.state.lift != "up":
            return
        if self.now() - self._last_touch < sm.wait_min * 60:
            return
        if check_lift("down", self.sim.state, settings, self.vision.hand_alert).allowed:
            self.sim.lift("down")
            self._safe_fired = True

    # -- background loops -------------------------------------------------
    def tick_elapsed(self) -> None:
        """Tick by the measured time since the previous tick (no drift)."""
        t = self.now()
        dt, self._last_tick = max(0.0, t - self._last_tick), t
        self.tick(dt)

    async def _tick_loop(self) -> None:
        self._last_tick = self.now()
        while True:
            await asyncio.sleep(1.0)
            try:
                self.tick_elapsed()
            except Exception:
                log.exception("tick failed")

    def start_loops(self) -> None:
        self._tick_task = asyncio.get_running_loop().create_task(self._tick_loop())
        self.vision.start()

    async def stop_loops(self) -> None:
        task = getattr(self, "_tick_task", None)
        if task:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
        await self.vision.stop()


def default_networks() -> list[dict]:
    return [
        {"ssid": "HAEWOO-OFFICE", "signal": 86, "band": "5 GHz", "secured": True, "connected": True},
        {"ssid": "HAEWOO-GUEST", "signal": 64, "band": None, "secured": True, "connected": False},
        {"ssid": "DentalLab_2G", "signal": 41, "band": None, "secured": True, "connected": False},
        {"ssid": "Free_WiFi", "signal": 28, "band": None, "secured": False, "connected": False},
    ]
