import pytest
from fastapi.testclient import TestClient

from app.config import AppConfig
from app.main import create_app
from app.vision.registry import VisionConfig

ZERO = {"latency_s": [0, 0], "jitter": 0}


class FakeNow:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t

    def advance(self, s: float) -> None:
        self.t += s


def make_config(**kw) -> AppConfig:
    return AppConfig(
        db_url="sqlite://", start_loops=False,
        vision=VisionConfig(options={"detector": ZERO, "quality": ZERO, "stack_height": ZERO}),
        **kw,
    )


@pytest.fixture
def fake_now():
    return FakeNow()


@pytest.fixture
def app(fake_now):
    return create_app(make_config(demo_panel=True), now=fake_now)


@pytest.fixture
def client(app):
    return TestClient(app)


@pytest.fixture
def rt(app):
    return app.state.runtime


@pytest.fixture
def demo_on(client):
    return client


@pytest.fixture
def client_no_demo():
    return TestClient(create_app(make_config(demo_panel=False)))


@pytest.fixture
def client_auth():
    return TestClient(create_app(make_config(basic_auth_user="u", basic_auth_pass="p")))
