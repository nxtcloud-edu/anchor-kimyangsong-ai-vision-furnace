import random

import pytest

from app.furnace.schedule import ZIRCONIA_1530
from app.furnace.simulator import FurnaceSimulator

ORDER = ["건조", "가열 1", "가열 2", "냉각 1", "냉각 2", "오픈 온도"]


def started():
    sim = FurnaceSimulator(rng=random.Random(0))
    sim.start(ZIRCONIA_1530)
    return sim


def run(sim, dt, until=8 * 3600):
    seen = [sim.state.stage_name]
    while sim.state.status == "running" and sim.state.elapsed_s < until:
        sim.step(dt)
        if seen[-1] != sim.state.stage_name:
            seen.append(sim.state.stage_name)
    return seen


def test_full_run_dt_60():
    sim = started()
    assert run(sim, 60) == ORDER and sim.state.status == "done"
    assert sim.state.elapsed_s / 60 == pytest.approx(361.75, rel=0.02)


def test_large_dt_visits_all_stages_in_order():
    sim = started()
    assert run(sim, 600) == ORDER and sim.state.status == "done"
    assert sim.state.elapsed_s / 60 == pytest.approx(361.75)


def test_pause_freezes_elapsed():
    sim = started()
    sim.step(120)
    sim.pause()
    e = sim.state.elapsed_s
    sim.step(300)
    assert sim.state.elapsed_s == e and sim.state.status == "paused"
    sim.resume()
    sim.step(10)
    assert sim.state.elapsed_s == e + 10


def test_stop_cools_toward_ambient():
    sim = started()
    sim.step(3600)
    sim.stop()
    t = sim.state.temp_c
    sim.step(600)
    assert sim.state.status == "stopped" and sim.state.temp_c < t


def test_offset_applies_to_display():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0)
    sim.set_temp_offset(10)
    assert sim.state.temp_c == pytest.approx(35)


def test_remaining_and_progress():
    sim = started()
    sim.step(3600)
    assert sim.state.remaining_s == pytest.approx(sim.state.total_s - sim.state.elapsed_s)
    assert 0 < sim.state.progress < 1


def test_lift_moves_then_arrives():
    sim = FurnaceSimulator()
    sim.lift("down")
    assert sim.state.lift == "moving_down"
    sim.step(3.0)
    assert sim.state.lift == "down"


def test_skip_stage():
    sim = started()
    sim.skip_stage()
    assert sim.state.stage_name == "가열 1"


def test_done_holds_idle_temp():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0)
    sim.set_idle_temp(300)
    sim.start(ZIRCONIA_1530)
    run(sim, 600)
    sim.step(3600)
    assert sim.state.setpoint_c == 300


def test_history_sampled_every_60s_and_capped():
    sim = started()
    sim.step(600)
    assert len(sim.state.history) == 11  # t=0..600
    sim.step(70000)
    assert len(sim.state.history) <= 1000


def test_initial_state():
    s = FurnaceSimulator().state
    assert (s.status, s.lift, s.temp_c, s.setpoint_c) == ("idle", "up", 25.0, 25.0)
    s.model_dump_json()


def test_cleaning_runs_then_returns_idle():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0)
    sim.start_cleaning()
    assert sim.state.status == "cleaning"
    sim.step(3000)  # 600도 도달(28.75분) 후 유지 중
    assert sim.state.status == "cleaning" and sim.state.setpoint_c == 600
    sim.step(600)  # 총 58.75분 경과
    assert sim.state.status == "idle"


def test_night_holds():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0)
    sim.start_night(200)
    sim.step(3000)
    assert sim.state.status == "night" and sim.state.temp_c == pytest.approx(200, abs=1)


def test_vacuum_test():
    sim = FurnaceSimulator(rng=random.Random(0))
    sim.start_vacuum_test(duration_s=60)
    sim.step(30)
    assert sim.state.status == "vacuum_test" and sim.state.vacuum_pct == pytest.approx(49)
    sim.step(40)
    assert sim.state.status == "idle" and sim.state.vacuum_pct == 0


def test_start_while_running_rejected():
    sim = started()
    with pytest.raises(ValueError):
        sim.start(ZIRCONIA_1530)
