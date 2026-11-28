import httpx
import pytest

from app.vision.adapters.http import (
    HttpDetector, HttpQualityClassifier, HttpStackHeightEstimator, ModelResponseError,
)
from app.vision.registry import VisionConfig, build_models
from dataclasses import replace
from tests.vision.conftest import blank_frame as frame

STACK = {"crucibles": [], "top_edge_y": None, "seat_offset_px": {"u": 0, "v": 0}, "in_view": False}


def mock_client(status=200, json=None, handler=None):
    h = handler or (lambda req: httpx.Response(status, json=json))
    return httpx.Client(transport=httpx.MockTransport(h), base_url="http://m")


def test_http_detector_roundtrip():
    seen = {}

    def handler(req):
        seen["path"] = req.url.path
        seen["body"] = req.content
        return httpx.Response(200, json={"objects": []})

    d = HttpDetector("http://m", client=mock_client(handler=handler))
    assert d.detect(frame()).objects == []
    assert seen["path"] == "/detect"
    assert b'name="image"' in seen["body"] and b'name="frame_id"' in seen["body"]
    assert b"\xff\xd8" in seen["body"]
    assert d.info.name == "http:http://m" and d.info.version == "remote"


def test_http_detector_bad_payload_raises():
    d = HttpDetector("http://m", client=mock_client(json={"objects": [{"id": 0}]}))
    with pytest.raises(ModelResponseError):
        d.detect(frame())


def test_http_error_status_raises():
    d = HttpDetector("http://m", client=mock_client(status=500, json={}))
    with pytest.raises(ModelResponseError, match="500"):
        d.detect(frame())


def test_network_error_raises():
    def boom(req):
        raise httpx.ConnectError("down")

    d = HttpDetector("http://m", client=mock_client(handler=boom))
    with pytest.raises(ModelResponseError, match="down"):
        d.detect(frame())


def test_http_quality_sends_roi_of():
    seen = {}

    def handler(req):
        seen["path"] = req.url.path
        seen["body"] = req.content
        return httpx.Response(200, json={"target_object_id": 3, "defect_score": 0.1, "defects": []})

    c = HttpQualityClassifier("http://m", client=mock_client(handler=handler))
    out = c.classify(replace(frame(), roi_of=3))
    assert out.target_object_id == 3 and seen["path"] == "/classify"
    assert b'name="roi_of"' in seen["body"]


def test_http_stack_roundtrip():
    e = HttpStackHeightEstimator("http://m", client=mock_client(json=STACK))
    assert e.estimate(frame()).in_view is False


def test_registry_builds_http(store):
    m = build_models(VisionConfig(detector="http:http://m", quality="http:http://q",
                                  stack_height="http:http://s"), store)
    assert isinstance(m.detector, HttpDetector)
    assert isinstance(m.quality, HttpQualityClassifier)
    assert isinstance(m.stack_height, HttpStackHeightEstimator)


def test_http_model_name_version_override_via_options():
    cfg = VisionConfig(detector="http:http://10.0.0.5:9000", quality="http:http://10.0.0.5:9000",
                       options={"detector": {"name": "aivex-yolo", "version": "1.2"}})
    models = build_models(cfg, None)
    assert models.detector.info.model_dump() == {"name": "aivex-yolo", "version": "1.2"}
    assert models.quality.info.name == "http:http://10.0.0.5:9000"
