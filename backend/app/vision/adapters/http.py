"""Adapters that call a remote model server over HTTP."""
import cv2
import httpx
from pydantic import BaseModel, ValidationError

from app.camera.frame import Frame
from app.vision.contracts import (
    DetectionOutput,
    ModelInfo,
    QualityOutput,
    StackHeightOutput,
)


class ModelResponseError(Exception):
    """The model server failed or returned something that breaks the contract."""


def _jpeg(frame: Frame) -> bytes:
    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(frame.image, cv2.COLOR_RGB2BGR))
    if not ok:
        raise ModelResponseError(f"could not encode frame {frame.id} as JPEG")
    return buf.tobytes()


class _HttpModel:
    def __init__(self, base_url: str, client: httpx.Client | None = None, timeout: float = 5.0,
                 name: str | None = None, version: str | None = None):
        self.base_url = base_url.rstrip("/")
        self.client = client or httpx.Client(timeout=timeout)
        # name/version (config `options`) replace the on-screen model line so it needn't show the URL.
        self.info = ModelInfo(name=name or "http:" + base_url, version=version or "remote")

    def _post[T: BaseModel](self, path: str, frame: Frame, schema: type[T],
                            extra: dict[str, str] | None = None) -> T:
        data = {"frame_id": frame.id, **(extra or {})}
        url = self.base_url + path
        try:
            resp = self.client.post(url, data=data, files={"image": ("frame.jpg", _jpeg(frame), "image/jpeg")})
            resp.raise_for_status()
            return schema.model_validate(resp.json())
        except httpx.HTTPStatusError as e:
            raise ModelResponseError(f"{url} returned HTTP {e.response.status_code}") from e
        except httpx.HTTPError as e:
            raise ModelResponseError(f"{url} request failed: {e}") from e
        except (ValidationError, ValueError) as e:
            raise ModelResponseError(f"{url} returned an invalid response: {e}") from e


class HttpDetector(_HttpModel):
    def detect(self, frame: Frame) -> DetectionOutput:
        return self._post("/detect", frame, DetectionOutput)


class HttpQualityClassifier(_HttpModel):
    def classify(self, roi: Frame) -> QualityOutput:
        extra = {"roi_of": str(roi.roi_of)} if roi.roi_of is not None else None
        return self._post("/classify", roi, QualityOutput, extra)


class HttpStackHeightEstimator(_HttpModel):
    def estimate(self, frame: Frame) -> StackHeightOutput:
        return self._post("/estimate", frame, StackHeightOutput)
