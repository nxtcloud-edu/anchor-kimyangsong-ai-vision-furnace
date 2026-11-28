from collections.abc import Callable

from app.camera.manager import CameraManager
from app.vision.service import VisionService

SPEEDS = (1, 10, 60, 600)


class DemoController:
    def __init__(
        self,
        camera: CameraManager,
        vision: VisionService,
        runtime_speed: Callable[[float], None],
        skip_stage: Callable[[], None],
    ):
        self._camera = camera
        self._vision = vision
        self._runtime_speed = runtime_speed
        self._skip = skip_stage

    def scenarios(self) -> list[str]:
        return self._camera.scenarios()

    def set_scenario(self, key: str) -> None:
        self._camera.use(key)
        self._vision.latest.clear()

    def set_speed(self, factor: float) -> None:
        if factor not in SPEEDS:
            raise ValueError(f"배속은 {', '.join(map(str, SPEEDS))} 중 하나여야 합니다")
        self._runtime_speed(factor)

    def skip(self) -> None:
        self._skip()
