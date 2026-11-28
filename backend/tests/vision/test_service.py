import asyncio
import random
from pathlib import Path

import pytest

from app.camera.manager import CameraManager
from app.demo import DemoController
from app.vision.calib import load_calib
from app.vision.contracts import DetectedObject, DetectionOutput
from app.vision.fixtures import FixtureStore
from app.vision.registry import VisionModels, VisionConfig, build_models
from app.vision.service import VisionService

SAMPLES = Path(__file__).resolve().parents[3] / "samples"
FAST = {"latency_s": (0, 0), "jitter": 0}


def make(models_override=None, interval=0.01):
    store = FixtureStore(SAMPLES)
    cfg = VisionConfig(options={s: FAST for s in ("detector", "quality", "stack_height")})
    models = build_models(cfg, store)
    if models_override:
        models = VisionModels(**{**models.__dict__, **models_override})
    camera = CameraManager(store, SAMPLES)
    sent: list[dict] = []

    async def broadcast(msg):
        sent.append(msg)

    svc = VisionService(models, camera, load_calib(SAMPLES / "stack_calib.json"), broadcast,
                        hand_interval_s=interval)
    speeds = []
    demo = DemoController(camera, svc, speeds.append, lambda: speeds.append("skip"))
    return svc, sent, demo, speeds


@pytest.fixture
def env():
    return make()


class BadDetector:
    info = build_models(VisionConfig(), FixtureStore(SAMPLES)).detector.info

    def detect(self, frame):
        return DetectionOutput(objects=[DetectedObject(
            id=1, kind="hand", sinter=None, bbox=(-50, 0, 10, 10), score=0.9)])


async def test_hand_alert_broadcasts_only_on_change(env):
    service, sent, demo, _ = env
    demo.set_scenario("hand_in_chamber")
    await service.hand_watch_once()
    await service.hand_watch_once()
    demo.set_scenario("tray_pre_sinter")
    await service.hand_watch_once()
    assert [m["data"]["hand"] for m in sent if m["type"] == "alarm"] == [True, False]
    assert service.latest == {}


async def test_invalid_model_output_emits_error_and_keeps_state():
    service, sent, _, _ = make({"detector": BadDetector()})
    service.hand_alert = True
    ev = await service.run("detection")
    assert ev.error == "모델 응답 오류" and ev.result is None and ev.judgement is None
    assert service.hand_alert is True and service.latest == {} and sent == []
    await service.hand_watch_once()
    assert service.hand_alert is True


async def test_quality_crops_detected_object(env):
    service, _, demo, _ = env
    demo.set_scenario("tray_post_sinter")
    fx = service.camera._store.get("tray_post_sinter")
    defect_id = next(i for i, q in fx.quality.items() if q.defect_score >= 0.5)
    await service.run("detection")
    ev = await service.run("quality", target_object_id=defect_id)
    assert ev.judgement.verdict == "defect" and ev.result.output.target_object_id == defect_id
    assert ev.result.inference_ms >= 0


async def test_quality_runs_detection_first_when_missing(env):
    service, _, demo, _ = env
    demo.set_scenario("tray_post_sinter")
    fx = service.camera._store.get("tray_post_sinter")
    defect_id = next(i for i, q in fx.quality.items() if q.defect_score >= 0.5)
    ev = await service.run("quality", target_object_id=defect_id)
    assert ev.error is None and "detection" in service.latest


async def test_quality_missing_target(env):
    service = env[0]
    assert (await service.run("quality", target_object_id=999)).error == "대상을 찾을 수 없습니다"


async def test_stack_uses_calib(env):
    service, _, demo, _ = env
    demo.set_scenario("stack_too_tall")
    assert (await service.run("stack_height")).judgement.status == "too_tall"
    assert "stack_height" in service.latest


async def test_frame_is_retrievable(env):
    service = env[0]
    ev = await service.run("detection")
    assert service.camera.get_frame(ev.frame_id) is not None


async def test_vision_broadcast_is_json_dict(env):
    service, sent, _, _ = env
    await service.run("detection")
    msg = next(m for m in sent if m["type"] == "vision")
    assert msg["data"]["mode"] == "detection" and isinstance(msg["data"]["frame_id"], str)


async def test_loop_start_stop_and_set_scenario_clears_latest():
    service, sent, demo, _ = make()
    await service.run("detection")
    demo.set_scenario("hand_in_chamber")
    assert service.latest == {}
    service.start()
    await asyncio.sleep(0.2)
    await service.stop()
    assert service.hand_alert is True
    assert [m["data"]["hand"] for m in sent if m["type"] == "alarm"] == [True]


def test_frame_buffer_keeps_last_10(env):
    cam = env[0].camera
    ids = [cam.read().id for _ in range(12)]
    assert cam.get_frame(ids[0]) is None and cam.get_frame(ids[-1]) is not None
    assert cam.get_frame(ids[2]) is not None


def test_speed_values_and_skip(env):
    _, _, demo, speeds = env
    with pytest.raises(ValueError):
        demo.set_speed(5)
    demo.set_speed(60)
    demo.skip()
    assert speeds == [60, "skip"]
    assert "hand_in_chamber" in demo.scenarios()


async def test_loop_survives_camera_and_broadcast_errors():
    service, sent, demo, _ = make()
    demo.set_scenario("hand_in_chamber")
    real_read, real_bc = service.camera.read, service._broadcast
    calls = {"read": 0, "bc": 0}

    def flaky_read(*a, **k):
        calls["read"] += 1
        if calls["read"] == 1:
            raise RuntimeError("camera down")
        return real_read(*a, **k)

    async def flaky_bc(msg):
        calls["bc"] += 1
        if calls["bc"] == 1:
            raise RuntimeError("ws down")
        await real_bc(msg)

    service.camera.read = flaky_read
    service._broadcast = flaky_bc
    service.start()
    await asyncio.sleep(0.3)
    await service.stop()
    assert service.hand_alert is True and calls["read"] > 2


async def test_run_never_raises_on_read_or_broadcast_failure():
    service, _, _, _ = make()

    async def bad_bc(msg):
        raise RuntimeError("ws down")

    service._broadcast = bad_bc
    ev = await service.run("detection")
    assert ev.error is None and ev.judgement is not None and "detection" in service.latest

    def bad_read(*a, **k):
        raise RuntimeError("camera down")

    service.camera.read = bad_read
    ev = await service.run("detection")
    assert ev.error == "모델 응답 오류"


async def test_hand_watch_does_not_evict_detection_frame():
    service, _, demo, _ = make()
    demo.set_scenario("tray_post_sinter")
    ev = await service.run("detection")
    for _ in range(15):
        await service.hand_watch_once()
    assert service.camera.get_frame(ev.frame_id) is not None


async def test_quality_reruns_detection_when_frame_evicted():
    service, _, demo, _ = make()
    demo.set_scenario("tray_post_sinter")
    fx = service.camera._store.get("tray_post_sinter")
    defect_id = next(i for i, q in fx.quality.items() if q.defect_score >= 0.5)
    old = await service.run("detection")
    for _ in range(12):
        service.camera.read()  # evicts the stored detection frame
    assert service.camera.get_frame(old.frame_id) is None
    ev = await service.run("quality", target_object_id=defect_id)
    assert ev.error is None and ev.judgement.verdict == "defect"
    assert service.latest["detection"].frame_id != old.frame_id
    assert ev.frame_id == service.latest["detection"].frame_id
