# AIVEX — AI 비전 가마 제어 시연 MVP

소결로(가마) 제어 화면에 AI 비전 세 가지(객체 검출, 양품·불량 판정, 도가니 적층 높이)와 손 감지 안전 경보를 붙인 시연용 웹 앱이다. 화면은 1280×800 고정 레이아웃이며 창 크기에 맞춰 비율을 유지한다. 실제 하드웨어, Wi-Fi, 업데이트, 계정 연동, USB는 모두 시뮬레이션이다.

![카메라 화면 — 객체 검출](docs/images/camera-detection.png)

- 백엔드: FastAPI + SQLite (`backend/`, uv, Python 3.12)
- 프론트엔드: Vite + React + TypeScript (`frontend/`)
- 비전 모델: 기본은 샘플 기반 목업(`samples/`). 실제 모델로 교체하는 방법은 아래 4장.
- 판정(카운트, 경보, 양품/불량, TOO TALL)은 모두 `backend/app/vision/domain.py`에서 한다. 모델은 박스·점수·폴리곤·좌표만 반환한다.

## 1. 실행

### 로컬 개발

```bash
# 백엔드 (시연 패널 켬)
cd backend
uv sync
DEMO_PANEL=1 uv run uvicorn app.main:app --port 8000

# 프론트엔드 (다른 터미널, /api 와 /ws 는 :8000 으로 프록시)
cd frontend
npm ci
npm run dev        # http://localhost:5173
```

테스트: `cd backend && uv run pytest -q`, `cd frontend && npx vitest run`, `cd frontend && npx playwright test`(처음 한 번 `npx playwright install chromium`).

### Docker

```bash
docker compose up -d --build     # http://localhost:8000
docker compose down
```

- SQLite DB는 이름 있는 볼륨 `aivex-data`(컨테이너의 `/app/data/furnace.db`, `DB_URL=sqlite:////app/data/furnace.db`)에 저장된다. `docker compose down`으로는 지워지지 않고, `docker compose down -v`를 하면 지워진다. 꺼내 보려면 `docker compose cp aivex:/app/data/furnace.db ./furnace.db`.
- 컨테이너는 root가 아닌 사용자 `app`(uid 1000)으로 실행된다. 이미지 안의 `/app/data`는 이 사용자 소유이고, 새 이름 있는 볼륨은 그 소유권을 이어받는다. 호스트 폴더를 바인드 마운트하려면(`./data:/app/data`) 그 폴더를 uid 1000이 쓸 수 있게 해 둔다(`sudo chown 1000:1000 data`).
- 이미지에는 프론트 빌드 결과(`/app/static`)와 `samples/`(`/app/samples`)가 들어 있다.

### 환경변수

| 이름 | 설명 |
|---|---|
| `DEMO_PANEL=1` | `/api/demo/*`와 시연 패널을 연다. 없으면 모두 404 |
| `BASIC_AUTH_USER` / `BASIC_AUTH_PASS` | 둘 다 설정하면 전체 경로에 기본 인증. 비어 있으면 꺼짐 |
| `DB_URL` | DB 위치. 실효 기본값은 `backend/config.yaml`의 파일 DB `sqlite:///./furnace.db` (코드 기본값 메모리 `sqlite://`는 config.yaml이 없을 때만). Docker는 `sqlite:////app/data/furnace.db` |
| `SAMPLES_DIR` | 샘플 폴더 |
| `CALIB_PATH` | 적층 캘리브레이션 (기본 `SAMPLES_DIR/stack_calib.json`) |
| `STATIC_DIR` | 프론트 빌드 결과. 지정하면 `/`에서 SPA를 서빙 |
| `VISION` | 비전 모델 설정 JSON(config.yaml의 `vision` 블록 전체를 대체). §4 "Docker에서 교체하기" 참고 |

`compose.yaml`은 `DEMO_PANEL`을 기본 1로 켠다(시연용이 아니면 `DEMO_PANEL=0`). 기본 인증은 `BASIC_AUTH_USER`와 `BASIC_AUTH_PASS`를 **둘 다** 설정해야만 켜진다.

우선순위는 환경변수 > `backend/config.yaml` > 기본값이다.

## 2. 시연 방법

- 시연 패널: `Shift+D`로 열고 닫는다. 주소에 `?demo=1`을 붙이면 처음부터 열린다. 브라우저 우측 하단에 고정되고 **1280×800 스테이지 밖**이라서 스테이지만 녹화하면 보이지 않는다. `DEMO_PANEL=1`이 아니면 패널은 나타나지 않는다.
- 패널 기능: 시나리오 버튼 6개, 배속 ×1 / ×10 / ×60 / ×600, 다음 단계로 건너뛰기.
- 카메라 화면: 처음 들어오면 AI 표시가 꺼진 기본 화면(014)이다. 모드 버튼(객체 검출 / 양품·불량 / 적층 높이)을 누르면 AI 표시가 **자동으로 켜지고**, 오른쪽 AI 표시 스위치로 다시 끌 수 있다.
- 추천 녹화 순서:
  1. 정상 트레이 — `tray_pre_sinter`, 카메라 화면(`/settings/camera`)에서 객체 검출 버튼을 누른다
  2. 손 — `hand_in_chamber`, 어느 화면에서든 상단에 "경보 — 손 감지"
  3. 양품/불량 — `tray_post_sinter`, 양품·불량 모드에서 물체를 눌러 판정 확인
  4. 적층 3종 — `stack_ok`, `stack_too_tall`, `stack_off_seat`, 적층 높이 모드
  5. 홈에서 스케줄 시작 후 ×600으로 진행

## 3. 화면 목록과 스크린샷 번호

참고 스크린샷은 `docs/reference/screens/NNN.png`(1280×800)이다.

| # | 화면 | 경로 |
|---|---|---|
| 001 | 가마청소 | `/settings/cleaning` |
| 002 | 유휴온도 | `/settings/idletemp` |
| 003 | 진공 테스트 | `/settings/vacuum` |
| 004 | 나이트모드 | `/settings/night` |
| 005 | 스케줄 수정 | `/schedule/:id/edit` |
| 006 | 스케줄 추가 | `/schedule/new` |
| 007 | 장치 정보 | `/settings/device` |
| 008 | 제품 등록 | `/settings/register` |
| 009 | 소프트웨어 업데이트 | `/settings/update` |
| 010 | 트레이 | `/settings/tray` |
| 011 | 세이프모드 | `/settings/safemode` |
| 012 | 온도보정 | `/settings/tempcal` |
| 013 | 네트워크 설정 | `/settings/network` |
| 014 | 카메라 | `/settings/camera` |
| 015 | 콘텐츠허브 | `/settings/contenthub` |
| 016 | 시스템 환경설정 | `/settings/system` |
| 017 | 스케줄 (그래프 편집) | `/schedule` |
| 018 | 스케줄 시작 확인 모달 | `/` + 모달 |
| 019 | 프로토콜 전체 단계 모달 | `/` + 모달 |
| 020 | 홈 — 가열 중 | `/` (실행 중) |
| 021 | 홈 — 시작 대기 | `/` (대기) |

AI 비전 모드(객체 검출 / 양품·불량 / 적층 높이)는 `docs/reference/demo.mp4` 영상 프레임을 기준으로 만들었다. 화면 캡처는 `cd frontend && npx playwright test e2e/visual`(결과는 `frontend/e2e/visual/out/`).

## 4. 실제 AI 모델 교체 가이드

비전 모델은 세 슬롯이다: `detector`(객체 검출), `quality`(양품·불량), `stack_height`(적층 높이). 슬롯마다 `backend/config.yaml`의 값 하나로 목업과 실제 모델을 바꾼다. **코드 수정은 필요 없다.**

### 계약

- 좌표는 **원본 프레임 픽셀**, 박스는 `[x1, y1, x2, y2]`, 점수는 0~1.
- 모델은 박스·점수·폴리곤·좌표만 돌려준다. 카운트·경보·양품/불량·TOO TALL 판정은 서버(`domain.py`)가 한다.
- JSON Schema: `docs/contracts/detection.schema.json`, `quality.schema.json`, `stack_height.schema.json`, `vision_result.schema.json` (전체 API는 `docs/contracts/openapi.json`).
- 프레임 밖 박스, 점수 > 1, 스키마 불일치가 와도 서버는 죽지 않는다. "모델 응답 오류" 이벤트를 보내고 손 경보 상태는 마지막 정상값을 유지한다.

### 방법 A: 파이썬 클래스 (`python:`)

`backend/app/vision/ports.py`의 Protocol을 구현한다. 세 슬롯 모두 `info: ModelInfo` 속성이 있어야 한다.

```python
# mypkg/yolo.py
from app.camera.frame import Frame            # frame.image: H×W×3 RGB uint8, frame.id, frame.roi_of
from app.vision.contracts import DetectionOutput, ModelInfo
from app.vision.adapters.yolo_mapping import detections_from_yolo

class YoloDetector:
    info = ModelInfo(name="yolo-aivex", version="1.0")

    def __init__(self, weights: str, conf: float = 0.25):
        from ultralytics import YOLO
        self.model = YOLO(weights)
        self.conf = conf

    def detect(self, frame: Frame) -> DetectionOutput:
        r = self.model.predict(frame.image, conf=self.conf, verbose=False)[0]
        rows = [
            (r.names[int(c)], float(s), tuple(map(float, b)))   # (클래스명, 점수, [x1,y1,x2,y2])
            for c, s, b in zip(r.boxes.cls, r.boxes.conf, r.boxes.xyxy.tolist())
        ]
        return detections_from_yolo(rows)
```

`backend/config.yaml`:

```yaml
db_url: sqlite:///./furnace.db
vision:
  detector: "python:mypkg.yolo:YoloDetector"
  quality: mock                 # 슬롯별로 따로 바꿀 수 있다
  stack_height: mock
  options:                      # 슬롯 이름 → 생성자 kwargs
    detector:
      weights: /models/aivex.pt
      conf: 0.3
```

`mypkg`는 백엔드 파이썬 환경에서 import 가능해야 한다(`uv add`, `PYTHONPATH` 등). Docker에서는 이미지에 패키지를 넣고 `config.yaml`을 마운트한다.

**YOLO 5클래스**(`single_pre`, `single_post`, `bridge_pre`, `bridge_post`, `hand`)를 쓰면 `detections_from_yolo(rows)`가 종류(단일/브릿지/손)와 소성 전·후 구분으로 매핑해 준다. 다른 클래스 이름이 오면 `ValueError`.

### 방법 B: HTTP 모델 서버 (`http:`)

```yaml
vision:
  detector: "http:http://model-server:9000"
  quality: "http:http://model-server:9000"
  stack_height: "http:http://model-server:9000"
  options:
    detector: { timeout: 3.0 }     # 기본 5초
```

서버는 아래 세 엔드포인트를 구현한다. 요청은 모두 `multipart/form-data`이고 이미지는 JPEG이다.

| 엔드포인트 | 폼 필드 | 응답 JSON |
|---|---|---|
| `POST /detect` | `image`, `frame_id` | `detection.schema.json`의 output (`objects[]`) |
| `POST /classify` | `image`(물체 ROI 크롭), `frame_id`, `roi_of`(대상 물체 id) | `quality.schema.json`의 output (`target_object_id` = `roi_of`) |
| `POST /estimate` | `image`, `frame_id` | `stack_height.schema.json`의 output (도가니 단 폴리곤, 위험선 등) |

HTTP 오류, 타임아웃, 스키마 불일치는 모두 "모델 응답 오류"로 처리된다.

카메라 화면의 모델 줄은 기본으로 `http:<주소> · remote`를 보여 준다. 내부 주소를 화면에 드러내지 않으려면 `options`에 `name`/`version`을 준다.

```yaml
  options:
    detector: { name: aivex-yolo, version: "1.2", timeout: 3.0 }
```

### Docker에서 교체하기

이미지에는 저장소의 `backend/config.yaml`(모두 `mock`)이 `/app/config.yaml`로 들어 있다. 다시 빌드하지 않고 바꾸는 방법은 두 가지다.

1. **config.yaml 마운트** (권장): `compose.yaml`의 주석 `# - ./backend/config.yaml:/app/config.yaml:ro`를 풀고, 호스트의 `backend/config.yaml`에서 슬롯을 `http:` 주소로 바꾼 뒤 `docker compose up -d`. 모델 서버가 같은 compose에 있으면 서비스 이름(`http:http://model-server:9000`)으로, 호스트에서 돌면 `http:http://host.docker.internal:9000`(Linux는 `extra_hosts: ["host.docker.internal:host-gateway"]` 추가)으로 가리킨다.
2. **`VISION` 환경변수**: `vision` 블록 전체를 JSON 한 줄로 준다. 환경변수가 config.yaml보다 우선하며, 이때 config.yaml의 `vision` 블록은 **통째로** 무시된다(슬롯별 병합 아님).

   ```yaml
   environment:
     VISION: '{"detector": "http:http://model-server:9000", "quality": "http:http://model-server:9000", "stack_height": "mock", "options": {"detector": {"name": "aivex-yolo", "version": "1.2"}}}'
   ```

`python:` 방식(방법 A)은 모델 패키지와 그 의존성(ultralytics, torch 등)이 이미지 안에 있어야 하므로 **이미지를 다시 빌드**해야 한다. `backend/pyproject.toml`에 의존성을 추가(`uv add ...`)하고 패키지를 `Dockerfile`에 `COPY` 줄로 추가하거나(이미지에는 `backend/app`만 복사된다) PyPI 패키지로 의존성에 넣은 뒤 `docker compose build`. 가중치 파일은 볼륨으로 마운트하고(`- ./models:/models:ro`) `options`의 경로로 넘긴다.

### 계약 스위트로 검증하기

`backend/tests/vision/contract_suite.py`의 `check_detector` / `check_quality` / `check_stack`이 새 모델을 스키마 검증과 프레임 밖 좌표 검사로 확인한다.

```python
# backend/tests/vision/test_my_model.py
from tests.vision.conftest import blank_frame, frame_for   # 헬퍼 함수 (픽스처 아님)
from tests.vision.contract_suite import check_detector, check_quality, check_stack

# frame_for(store, key): 미니 샘플 `<key>`("tray", "stack")의 소스 이미지로 Frame을 만든다. store 픽스처는 conftest.py가 제공한다.
def test_my_detector(store):
    from mypkg.yolo import YoloDetector
    frame = frame_for(store, "tray")
    result = check_detector(YoloDetector(weights="/models/aivex.pt"), frame)
    assert result.output.objects

def test_my_http_detector():
    from app.vision.adapters.http import HttpDetector
    check_detector(HttpDetector("http://localhost:9000"), blank_frame(w=1280, h=720))
```

`store` 픽스처는 `backend/tests/fixtures/mini`(테스트용 미니 샘플)를 가리킨다. 실제 `samples/`로 검증하려면 `FixtureStore(Path("../samples"))`를 직접 만들어 `frame_for`에 넘긴다. `check_quality`에는 `roi_of`가 설정된 ROI 프레임을, `check_stack`에는 적층 장면 프레임을 넘긴다. 실행: `cd backend && uv run pytest tests/vision/test_my_model.py -q`.

## 5. 샘플·캘리브레이션 교체

목업 모델은 `samples/<시나리오>/source.*`와 `fixture.json`을, 적층은 `samples/stack_calib.json`(위험선)을 쓴다. 현재 소스는 클라이언트 영상에서 뽑은 임시 이미지다. 오버레이 없는 원본이 오면 `source.*`만 교체하고 좌표(와 `stack_calib.json`)를 다시 라벨링하면 된다. 자세한 절차는 [`samples/README.md`](samples/README.md).
