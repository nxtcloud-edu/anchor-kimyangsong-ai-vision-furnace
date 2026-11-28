# AI 비전 스마트 퍼니스 MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 소성로(AIVEX) 장비 화면 21장 전체와 카메라 화면 안의 AI 비전 3모드(객체 검출+손 경보 / 양품·불량 / 적층 높이)를 웹으로 구현한다. AI 모델은 인터페이스와 목업으로 두어 나중에 설정만 바꿔 실제 모델로 교체할 수 있게 한다.

**Architecture:** FastAPI 서버가 소성로 시뮬레이터, 설정·스케줄 저장(SQLite), 카메라 소스, 비전 모델 포트(Protocol)와 목업 어댑터, 판정 도메인, 안전 인터록을 가진다. React 앱은 1280×800 고정 스테이지를 브라우저 창에 맞춰 스케일링한다. REST로 명령·CRUD를 보내고, WebSocket으로 1초 주기 상태와 비전 이벤트를 받는다. **모델은 본 것만 돌려주고, 판정은 `vision/domain.py`가 한다.**

**Tech Stack:** Python 3.12, FastAPI, Pydantic v2, SQLModel(SQLite), OpenCV(headless)/Pillow/numpy, httpx, pytest · React 18, TypeScript, Vite, Zustand, TanStack Query, Recharts, react-router-dom, pretendard, openapi-typescript, Vitest + Testing Library, Playwright · Docker, uv, npm

**Spec:** `docs/specs/2026-11-27-ai-vision-furnace-mvp-design.md` (이 계획과 함께 읽을 것)

## Global Constraints

- 화면은 **1280×800** 고정 레이아웃이다. 브라우저 창에 맞춰 비율 유지 스케일링하고 남는 여백은 배경색으로 채운다.
- 모델 계약 좌표는 **원본 프레임 픽셀**, 박스는 `[x1, y1, x2, y2]`, 점수는 0~1이다.
- 모델(어댑터)은 박스·점수·폴리곤·좌표만 반환한다. 카운트, 경보, 양품/불량, TOO TALL 판정은 `backend/app/vision/domain.py`에서만 한다. 프론트에도 판정 로직을 두지 않는다.
- 실제 하드웨어, Wi-Fi, 업데이트, 계정 연동, USB는 모두 시뮬레이션한다.
- UI 문구는 한국어만 쓴다. 언어 선택 값은 저장만 한다.
- 디자인은 스크린샷(`docs/reference/screens/001~021.png`)의 다크 테마, 청록 강조색, 카드형 레이아웃을 따른다. 폰트는 Pretendard.
- **디자인 충실도 (사용자 요구: "최대한 예시 이미지들과 같게"):** 레이아웃, 간격, 글자 크기, 색, 아이콘 위치, 문구를 스크린샷과 최대한 똑같이 맞춘다. AI 비전 화면은 영상 프레임(`docs/reference/demo.mp4`)과 맞춘다. 화면을 만드는 모든 Task(10–16)는 커밋 전에 아래 비교 단계를 거친다.
  1. Playwright로 해당 화면을 1280×800으로 캡처한다(`frontend/e2e/visual/<번호>.png`).
  2. 참고 스크린샷과 나란히 놓고 직접 본다.
  3. 눈에 띄는 차이(배치, 크기, 색, 문구)가 없어질 때까지 고친다.
  4. 비교 이미지는 리뷰어가 확인할 수 있게 경로를 보고에 적는다.
- 스케줄 목표 온도 최대 **1,560°C**. 설정 범위: 유휴온도 300–600 / 나이트모드 100–300 / 트레이 제한 250–500(기본 400) / 온도보정 −100–100 / 세이프모드 대기 5–720분(프리셋 30·60·90·120).
- 환경변수: `DEMO_PANEL=1`일 때만 `/api/demo/*`와 시연 패널을 연다. `BASIC_AUTH_USER`/`BASIC_AUTH_PASS`를 설정하면 전체 경로에 기본 인증을 건다.
- 판정 문구 (그대로 쓸 것):
  - 검출: "검출 완료" / "보철물을 찾아 종류와 소성 상태를 구분했습니다"
  - 손: "경보 — 손 감지" / "챔버 안에 손이 있습니다 — 안전을 확인하세요"
  - 적층 정상: "정상" / "도가니가 받침에 바르게 놓였습니다"
  - TOO TALL: "경보 — TOO TALL" / "위험선을 넘었습니다 — 적층을 낮추세요"
  - 위치 이탈: "경보 — 위치 이탈" / "도가니가 받침에서 벗어났습니다 — 다시 올리세요"
  - 양품 사유: "표면이 고르고 매끈함", "균열 · 흑점 없음"

## Review Focus

1. **다른 화면에 있을 때 손이 들어옴:** 홈이나 스케줄 화면에 있어도 1초 안에 상단 경보 배너가 떠야 하고, 손이 사라지면 해제돼야 한다. → Task 8 `test_hand_alert_broadcasts_only_on_change`, Task 11 `HandAlarmBanner` 테스트.
2. **실제 모델이 잘못된 값을 반환:** 프레임 밖 박스, 점수 >1, 스키마 불일치가 와도 서버가 죽지 않아야 한다. "모델 응답 오류" 이벤트를 보내고, 손 경보 상태는 마지막 정상값을 유지해야 한다. → Task 8 `test_invalid_model_output_emits_error_and_keeps_state`.
3. **고배속(×600) 시뮬레이션:** 한 틱에 수백 초가 흘러도 단계를 건너뛰거나 순서가 뒤집히면 안 되고, 총 시간이 스케줄 계산과 맞아야 한다. → Task 6 `test_large_dt_visits_all_stages_in_order`.
4. **실행 중인 스케줄을 삭제·수정:** 409와 함께 "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"를 돌려줘야 한다. → Task 9 `test_cannot_delete_running_schedule`.
5. **WebSocket 끊김:** 서버가 재시작되면 상단 바가 "연결 끊김"으로 바뀌고, 1→2→4…최대 10초 간격으로 다시 붙어야 한다. → Task 10 `useLiveSocket` 재연결 테스트.

---

## File Structure

```
.gitignore
README.md                         # 실행·시연·모델 교체 가이드 (Task 16)
compose.yaml, Dockerfile          # Task 16
docs/reference/                   # 카톡 원본 자료 이동 (Task 1)
  demo.mp4, screens/001.png..021.png
docs/contracts/                   # JSON Schema·openapi 내보내기 결과 (Task 1)
samples/                          # 시나리오별 source + fixture.json, stack_calib.json (Task 5)
backend/
  pyproject.toml
  app/main.py                     # create_app()
  app/config.py                   # AppConfig (env + config.yaml)
  app/export_schemas.py
  app/vision/contracts.py         # 계약 (Task 1)
  app/vision/ports.py             # Protocol (Task 2)
  app/vision/fixtures.py          # 픽스처 로더 (Task 2)
  app/vision/registry.py          # 구현체 선택 (Task 2)
  app/vision/adapters/mock.py     # (Task 2)
  app/vision/adapters/yolo_mapping.py, http.py   # (Task 4)
  app/vision/calib.py, domain.py  # (Task 3)
  app/vision/service.py           # VisionService (Task 8)
  app/camera/frame.py, source.py, manager.py     # (Task 2, 8)
  app/furnace/schedule.py, simulator.py          # (Task 6)
  app/store/db.py, schedules.py, settings.py, seeds.py, contenthub.py   # (Task 7)
  app/safety/interlock.py         # (Task 8)
  app/demo.py                     # DemoController (Task 8)
  app/runtime.py                  # 틱 루프·브로드캐스트 (Task 9)
  app/api/*.py                    # 라우터 (Task 9)
  tests/...
frontend/
  src/stage/, theme/, layout/, components/, api/, store/, domain/
  src/pages/home/, schedule/, settings/<tab>/
  e2e/smoke.spec.ts
```

---

### Task 1: 저장소 초기화 + 백엔드 골격 + 모델 계약

**Files:**
- Create: `.gitignore`, `backend/pyproject.toml`, `backend/app/__init__.py`, `backend/app/main.py`, `backend/app/vision/__init__.py`, `backend/app/vision/contracts.py`, `backend/app/export_schemas.py`
- Move: 루트의 카톡 파일 → `docs/reference/demo.mp4`, `docs/reference/screens/001.png`~`021.png`(파일명 끝 번호 그대로), `docs/reference/sample-tray.png`(19-09-53 사진)
- Test: `backend/tests/test_health.py`, `backend/tests/vision/test_contracts.py`

**Interfaces:**
- Produces (`app.vision.contracts`):
  - `BBox = tuple[float, float, float, float]`
  - `ModelInfo(name: str, version: str)`
  - `FrameMeta(id: str, width: int, height: int, captured_at: datetime)`
  - `DetectedObject(id: int, kind: Literal["single","bridge","hand"], sinter: Literal["pre","post"] | None, bbox: BBox, score: float)`
  - `DetectionOutput(objects: list[DetectedObject])`
  - `Defect(type: Literal["crack","stain","chip","other"], score: float, bbox: BBox | None)`
  - `QualityOutput(target_object_id: int | None, defect_score: float, defects: list[Defect])`
  - `Crucible(tier: int, polygon: list[tuple[float, float]], score: float)`
  - `SeatOffset(u: float, v: float)`
  - `StackHeightOutput(crucibles: list[Crucible], top_edge_y: float | None, seat_offset_px: SeatOffset, in_view: bool)`
  - `DetectionResult / QualityResult / StackHeightResult`: 각각 `task: Literal[...]`, `model: ModelInfo`, `frame: FrameMeta`, `inference_ms: float`, `output: <해당 Output>`
  - `VisionResult = Annotated[DetectionResult | QualityResult | StackHeightResult, Field(discriminator="task")]`
  - `out_of_frame_issues(result) -> list[str]`
- Produces: `app.main.create_app(config: AppConfig | None = None) -> FastAPI`. 이 Task에서는 `GET /api/health`만 둔다.
- Produces: `app.export_schemas.export_schemas(out_dir: Path) -> list[Path]`

- [ ] **Step 1: 저장소를 초기화하고 참고 자료를 옮긴다**

`git init`. `.gitignore`에는 `.venv/`, `__pycache__/`, `node_modules/`, `frontend/dist/`, `*.db`, `.DS_Store`를 넣는다. 카톡 파일을 위 경로로 `mv`한다(삭제 금지).

- [ ] **Step 2: 백엔드 프로젝트를 만든다**

`backend/pyproject.toml`(uv)을 만든다. 의존성: fastapi, uvicorn[standard], pydantic>=2, pydantic-settings, sqlmodel, numpy, opencv-python-headless, pillow, httpx, pyyaml. dev 의존성: pytest, pytest-asyncio. `uv sync` 실행.

- [ ] **Step 3: 실패하는 테스트를 작성한다**

```python
# tests/test_health.py
def test_health():
    assert TestClient(create_app()).get("/api/health").json() == {"status": "ok"}

# tests/vision/test_contracts.py
def test_hand_must_not_have_sinter():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="hand", sinter="pre", bbox=(0, 0, 10, 10), score=0.9)

def test_prosthesis_requires_sinter():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter=None, bbox=(0, 0, 10, 10), score=0.9)

def test_score_must_be_0_to_1():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter="pre", bbox=(0, 0, 10, 10), score=1.2)

def test_bbox_must_be_ordered():
    with pytest.raises(ValidationError):
        DetectedObject(id=0, kind="single", sinter="pre", bbox=(10, 10, 5, 20), score=0.5)

def test_polygon_needs_three_points():
    with pytest.raises(ValidationError):
        Crucible(tier=1, polygon=[(0, 0), (1, 1)], score=0.9)

def test_vision_result_discriminates_on_task():
    r = TypeAdapter(VisionResult).validate_python({
        "task": "quality", "model": {"name": "m", "version": "1"},
        "frame": {"id": "f1", "width": 1280, "height": 720, "captured_at": "2026-11-27T18:55:02+09:00"},
        "inference_ms": 495,
        "output": {"target_object_id": 0, "defect_score": 0.88,
                   "defects": [{"type": "crack", "score": 0.86, "bbox": None}]}})
    assert isinstance(r, QualityResult)

def test_out_of_frame_issues():
    r = DetectionResult(task="detection", model=ModelInfo(name="m", version="1"),
        frame=FrameMeta(id="f", width=1280, height=720, captured_at=NOW), inference_ms=1,
        output=DetectionOutput(objects=[DetectedObject(id=0, kind="single", sinter="pre",
                                                       bbox=(1200, 700, 1300, 730), score=0.9)]))
    assert out_of_frame_issues(r) == ["objects[0].bbox outside frame 1280x720"]

def test_export_schemas(tmp_path):
    names = {p.name for p in export_schemas(tmp_path)}
    assert names == {"detection.schema.json", "quality.schema.json",
                     "stack_height.schema.json", "vision_result.schema.json", "openapi.json"}
```

- [ ] **Step 4: 테스트가 실패하는지 확인한다**

Run: `cd backend && uv run pytest -q`
Expected: FAIL (ImportError)

- [ ] **Step 5: 구현한다**

계약 모델은 `model_validator`와 `Field(ge=0, le=1)`로 규칙을 건다. `out_of_frame_issues`는 detection 박스, stack 폴리곤 점, `top_edge_y`를 프레임 크기와 비교한다. quality 박스는 ROI 기준이라 검사에서 제외한다. 메시지 형식은 테스트대로 쓴다. `export_schemas`는 `TypeAdapter(...).json_schema()`와 `create_app().openapi()`를 파일로 쓴다. `python -m app.export_schemas`는 기본으로 `../docs/contracts`에 쓴다.

- [ ] **Step 6: 테스트가 통과하는지 확인한다**

Run: `cd backend && uv run pytest -q`
Expected: 9 passed. 이어서 `uv run python -m app.export_schemas`로 `docs/contracts/`를 만든다.

- [ ] **Step 7: 커밋한다**

```bash
git add -A && git commit -m "feat: scaffold repo, backend skeleton and vision model contracts"
```

---

### Task 2: 카메라 프레임·소스 + 픽스처 + 목업 모델 + 레지스트리 + 계약 스위트

**Files:**
- Create: `backend/app/camera/__init__.py`, `frame.py`, `source.py`, `backend/app/vision/ports.py`, `fixtures.py`, `registry.py`, `adapters/__init__.py`, `adapters/mock.py`
- Test: `backend/tests/vision/contract_suite.py`(재사용 헬퍼), `test_mock_models.py`, `test_registry.py`, `backend/tests/camera/test_source.py`, `backend/tests/fixtures/mini/<scenario>/...`(테스트용 소형 픽스처)

**Interfaces:**
- Consumes: Task 1 contracts
- Produces:
  - `Frame` (dataclass): `id: str`, `image: np.ndarray` (H×W×3 RGB uint8), `captured_at: datetime`, `source_key: str | None = None`, `t: float = 0.0`, `roi_of: int | None = None`. 프로퍼티 `width`, `height`, `meta() -> FrameMeta`
  - `crop(frame: Frame, bbox: BBox, object_id: int) -> Frame` — 경계에 맞춰 자르고 `roi_of=object_id`를 설정한다
  - `CameraSource` Protocol: `key: str`, `read() -> Frame`
  - `FileSource(path: Path, key: str, now: Callable[[], float] = time.monotonic)` — 이미지는 같은 이미지를 반복한다. mp4는 `(now() - start) % duration` 시점의 프레임을 읽고 `t`를 설정한다
  - `ports.Detector / QualityClassifier / StackHeightEstimator` (spec 6.5 그대로, 각각 `info: ModelInfo`)
  - `Fixture` (pydantic): `scenario: str`, `source: str`, `detection: DetectionOutput | None`, `quality: dict[int, QualityOutput] = {}`, `stack_height: StackHeightOutput | None`, `frames: list[FixtureFrame] = []`. `FixtureFrame(t: float, detection: ..., stack_height: ...)`. 메서드 `at(t: float) -> FixtureFrame` (frames가 비면 최상위 값, 아니면 `t` 이하 마지막 프레임)
  - `FixtureStore(samples_dir: Path)`: `keys() -> list[str]`, `get(key) -> Fixture`, `source_path(key) -> Path`
  - `MockDetector / MockQualityClassifier / MockStackHeightEstimator(store: FixtureStore, rng: random.Random | None = None, jitter: float = 0.02, latency_s: tuple[float, float] = (0.40, 0.55))`
  - `VisionModels(detector, quality, stack_height)` (dataclass)
  - `VisionConfig(detector: str = "mock", quality: str = "mock", stack_height: str = "mock", options: dict[str, dict] = {})`
  - `build_models(cfg: VisionConfig, store: FixtureStore) -> VisionModels`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

테스트 픽스처 `tests/fixtures/mini/`: `tray/`(64×48 PNG, 단일 2개 + 손 1개, quality `{0: defect 0.9 crack}`)와 `stack/`(64×48, 도가니 2단).

```python
def test_mock_detector_returns_fixture_without_jitter(store):
    d = MockDetector(store, jitter=0, latency_s=(0, 0))
    out = d.detect(frame_for(store, "tray"))
    assert [o.kind for o in out.objects] == ["single", "single", "hand"]

def test_mock_jitter_keeps_contract(store):
    d = MockDetector(store, rng=random.Random(1), jitter=0.05, latency_s=(0, 0))
    for _ in range(50):
        check_detector(d, frame_for(store, "tray"))   # contract_suite: 스키마 + 프레임 경계 + 점수 0~1

def test_unknown_source_returns_empty(store):
    assert MockDetector(store, latency_s=(0, 0)).detect(blank_frame(key="nope")).objects == []

def test_quality_uses_roi_of(store):
    f = frame_for(store, "tray")
    roi = crop(f, (1, 1, 10, 10), object_id=0)
    q = MockQualityClassifier(store, jitter=0, latency_s=(0, 0)).classify(roi)
    assert q.target_object_id == 0 and q.defects[0].type == "crack"

def test_quality_default_is_good_when_unlabeled(store):
    roi = crop(frame_for(store, "tray"), (1, 1, 10, 10), object_id=1)
    assert MockQualityClassifier(store, jitter=0, latency_s=(0, 0)).classify(roi).defect_score == 0.05

def test_fixture_at_picks_last_frame_not_after_t():
    fx = Fixture(scenario="v", source="s.mp4", frames=[FixtureFrame(t=0, ...), FixtureFrame(t=2, ...)])
    assert fx.at(1.9) is fx.frames[0] and fx.at(2.0) is fx.frames[1]

def test_build_models_python_spec(store):
    m = build_models(VisionConfig(detector="python:tests.vision.dummy:DummyDetector",
                                  options={"detector": {"label": "x"}}), store)
    assert m.detector.info.name == "dummy" and m.detector.label == "x"

def test_build_models_unknown_spec(store):
    with pytest.raises(ValueError, match="unknown model spec: foo"):
        build_models(VisionConfig(detector="foo"), store)

def test_file_source_image_repeats(tmp_path): ...  # read() 두 번 → 같은 크기, id가 다름, source_key == key
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `cd backend && uv run pytest tests/vision tests/camera -q`
Expected: FAIL (ImportError)

- [ ] **Step 3: 구현한다**

목업 흔들림 규칙:
- 점수는 `±jitter`, 박스와 폴리곤 좌표는 `±jitter*100` px 범위에서 흔들고 프레임 경계와 0~1로 클램프한다.
- 박스를 흔든 뒤에도 x1<x2, y1<y2를 보장한다.
- 지연은 `time.sleep(rng.uniform(*latency_s))`로 흉내 낸다.

라벨이 없는 ROI는 `QualityOutput(target_object_id=roi_of, defect_score=0.05, defects=[])`를 반환한다.

레지스트리 스펙 형식:
- `mock`
- `http:<base_url>` (Task 4에서 연결. 이 Task에서는 `NotImplementedError`)
- `python:<module>:<attr>`. `options[<slot>]`을 kwargs로 넘긴다.

- [ ] **Step 4: 테스트가 통과하는지 확인한다**

Run: `cd backend && uv run pytest -q`
Expected: 전부 PASS

- [ ] **Step 5: 커밋한다**

```bash
git add -A && git commit -m "feat: camera frames, fixtures, mock vision models and registry"
```

---

### Task 3: 판정 도메인 + 캘리브레이션

**Files:**
- Create: `backend/app/vision/calib.py`, `backend/app/vision/domain.py`
- Test: `backend/tests/vision/test_domain.py`

**Interfaces:**
- Produces:
  - `StackCalib(calib_version: str, danger_line: list[tuple[float, float]], px_per_mm: float, seat_center: tuple[float, float], seat_tolerance_px: float, seat_baseline_y: float)`, `load_calib(path: Path) -> StackCalib`, `StackCalib.danger_y_at(x: float) -> float` (선형 보간, 양 끝 밖은 끝값)
  - `DetectionSummary(status: Literal["ok","hand_alert","empty"], counts: dict[str, int], hand_alert: bool, title: str, message: str)`. counts 키는 `single_pre, single_post, bridge_pre, bridge_post, hand`
  - `summarize_detection(out: DetectionOutput, *, min_score: float = 0.5, hand_threshold: float = 0.6) -> DetectionSummary`
  - `QualityVerdict(verdict: Literal["good","defect"], defect_score: float, reasons: list[str], title: str)`
  - `judge_quality(out: QualityOutput, *, threshold: float = 0.5, defect_min: float = 0.5) -> QualityVerdict`
  - `StackJudgement(status: Literal["ok","too_tall","off_seat","unknown"], tiers: int, over_px: float | None, over_mm: float | None, height_mm: float | None, seat_offset: SeatOffset, title: str, message: str)`
  - `judge_stack(out: StackHeightOutput, calib: StackCalib) -> StackJudgement`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
CAL = StackCalib(calib_version="t", danger_line=[(0, 200), (1280, 200)], px_per_mm=0.6,
                 seat_center=(640, 600), seat_tolerance_px=6.0, seat_baseline_y=610)

def test_detection_counts_and_ok():
    s = summarize_detection(det(("single","pre",.9), ("single","pre",.8), ("bridge","pre",.87), ("single","pre",.3)))
    assert s.counts == {"single_pre": 2, "single_post": 0, "bridge_pre": 1, "bridge_post": 0, "hand": 0}
    assert (s.status, s.title) == ("ok", "검출 완료")

def test_hand_alert():
    s = summarize_detection(det(("single","pre",.9), ("hand",None,.95)))
    assert s.hand_alert and s.status == "hand_alert" and s.title == "경보 — 손 감지"
    assert s.message == "챔버 안에 손이 있습니다 — 안전을 확인하세요"

def test_weak_hand_is_not_alert():
    assert not summarize_detection(det(("hand", None, .55))).hand_alert

def test_empty():
    assert summarize_detection(DetectionOutput(objects=[])).status == "empty"

def test_quality_defect_reasons():
    v = judge_quality(QualityOutput(target_object_id=0, defect_score=.88, defects=[
        Defect(type="crack", score=.86, bbox=None), Defect(type="stain", score=.41, bbox=None)]))
    assert (v.verdict, v.title, v.reasons) == ("defect", "판정: 불량", ["균열"])

def test_quality_good():
    v = judge_quality(QualityOutput(target_object_id=0, defect_score=.1, defects=[]))
    assert (v.verdict, v.title, v.reasons) == ("good", "판정: 양품", ["표면이 고르고 매끈함", "균열 · 흑점 없음"])

def test_stack_ok():
    j = judge_stack(stack(top=215, u=2.3, v=1.7, tiers=2), CAL)
    assert (j.status, j.tiers, j.over_px) == ("ok", 2, -15)
    assert j.height_mm == pytest.approx((610 - 215) / 0.6)

def test_stack_too_tall():
    j = judge_stack(stack(top=126, u=1, v=1, tiers=3), CAL)
    assert j.status == "too_tall" and j.over_px == 74 and j.over_mm == pytest.approx(74 / 0.6)
    assert j.message == "위험선을 넘었습니다 — 적층을 낮추세요"

def test_out_of_view_is_too_tall():
    assert judge_stack(stack(top=None, u=0, v=0, tiers=2, in_view=False), CAL).status == "too_tall"

def test_stack_off_seat():
    j = judge_stack(stack(top=362, u=8.7, v=15.1, tiers=1), CAL)
    assert j.status == "off_seat" and j.title == "경보 — 위치 이탈"

def test_too_tall_wins_over_off_seat():
    assert judge_stack(stack(top=100, u=20, v=20, tiers=3), CAL).status == "too_tall"

def test_no_crucible_is_unknown():
    assert judge_stack(StackHeightOutput(crucibles=[], top_edge_y=None,
        seat_offset_px=SeatOffset(u=0, v=0), in_view=True), CAL).status == "unknown"

def test_danger_line_interpolates():
    c = CAL.model_copy(update={"danger_line": [(0, 100), (100, 200)]})
    assert c.danger_y_at(50) == 150 and c.danger_y_at(-10) == 100
```

- [ ] **Step 2: 테스트가 실패하는지 확인한다**

Run: `cd backend && uv run pytest tests/vision/test_domain.py -q`
Expected: FAIL

- [ ] **Step 3: 구현한다**

`judge_stack` 판정 순서:
1. 도가니가 없으면 `unknown` ("도가니를 찾지 못했습니다" / "카메라에 도가니가 보이도록 놓아 주세요").
2. `in_view=False`이거나 `over_px > 0`이면 `too_tall`.
3. `hypot(u, v) > seat_tolerance_px`이면 `off_seat`.
4. 그 외는 `ok`.

계산 규칙:
- `over_px = round(danger_y_at(x_top) - top_edge_y)`. `x_top`은 가장 높은 단 폴리곤의 x 평균이다.
- `tiers`는 crucibles의 `tier` 최댓값이다.

결함 유형 문구: crack→"균열", stain→"표면 흑점(오염)", chip→"깨짐", other→"기타 결함". `defect_min` 이상 점수인 결함만 사유에 넣는다.

- [ ] **Step 4: 테스트가 통과하는지 확인한다** — `uv run pytest -q` 전부 PASS

- [ ] **Step 5: 커밋한다** — `git commit -am "feat: vision judgement domain and stack calibration"` (새 파일은 `git add`)

---

### Task 4: 실제 모델용 어댑터 골격 (YOLO 클래스 매핑, HTTP 모델 서버)

**Files:**
- Create: `backend/app/vision/adapters/yolo_mapping.py`, `backend/app/vision/adapters/http.py`
- Modify: `backend/app/vision/registry.py` (`http:` 스펙 연결)
- Test: `backend/tests/vision/test_yolo_mapping.py`, `test_http_adapters.py`

**Interfaces:**
- Produces:
  - `YOLO_CLASSES = {"single_pre": ("single","pre"), "single_post": ("single","post"), "bridge_pre": ("bridge","pre"), "bridge_post": ("bridge","post"), "hand": ("hand", None)}`
  - `detections_from_yolo(rows: Iterable[tuple[str, float, BBox]]) -> DetectionOutput` (id는 0부터 순서대로, 모르는 클래스는 `ValueError("unknown YOLO class: <name>")`)
  - `HttpDetector(base_url: str, client: httpx.Client | None = None, timeout: float = 5.0)` → `POST {base_url}/detect`. 본문은 multipart `image`(JPEG)와 `frame_id`, 응답은 `DetectionOutput` JSON. `HttpQualityClassifier`는 `/classify`(+`roi_of`), `HttpStackHeightEstimator`는 `/estimate`
  - `ModelResponseError(Exception)` — HTTP 오류나 스키마 불일치 시 발생

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
def test_yolo_rows_map_to_contract():
    out = detections_from_yolo([("bridge_post", .8, (1, 2, 30, 40)), ("hand", .9, (0, 0, 5, 5))])
    assert [(o.id, o.kind, o.sinter) for o in out.objects] == [(0, "bridge", "post"), (1, "hand", None)]

def test_unknown_yolo_class():
    with pytest.raises(ValueError, match="unknown YOLO class: cat"):
        detections_from_yolo([("cat", .9, (0, 0, 1, 1))])

def test_http_detector_roundtrip():
    def handler(req): assert req.url.path == "/detect"; return httpx.Response(200, json={"objects": []})
    d = HttpDetector("http://m", client=httpx.Client(transport=httpx.MockTransport(handler), base_url="http://m"))
    assert d.detect(frame()).objects == []

def test_http_detector_bad_payload_raises():
    d = HttpDetector("http://m", client=mock_client(json={"objects": [{"id": 0}]}))
    with pytest.raises(ModelResponseError):
        d.detect(frame())

def test_registry_builds_http(store):
    assert isinstance(build_models(VisionConfig(detector="http:http://m"), store).detector, HttpDetector)
```

- [ ] **Step 2: 실패 확인** — `uv run pytest tests/vision -q` FAIL
- [ ] **Step 3: 구현한다** — JPEG 인코딩은 `cv2.imencode(".jpg", RGB→BGR)`로 한다. `info`는 `ModelInfo(name="http:"+base_url, version="remote")`다.
- [ ] **Step 4: 통과 확인** — `uv run pytest -q` 전부 PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: YOLO class mapping and HTTP model adapters"`

---

### Task 5: 시연 샘플과 픽스처

**Files:**
- Create: `samples/README.md`, `samples/stack_calib.json`, 각 시나리오의 `samples/<scenario>/source.png` + `fixture.json`. 시나리오는 `tray_pre_sinter`, `tray_post_sinter`, `hand_in_chamber`, `stack_ok`, `stack_too_tall`, `stack_off_seat`
- Create: `scripts/extract_samples.sh` (영상 프레임 추출과 크롭 재현용)
- Test: `backend/tests/samples/test_samples.py`

**Interfaces:**
- Consumes: Task 2 `FixtureStore`, Task 1 `out_of_frame_issues`, Task 3 `judge_stack`, `summarize_detection`, `judge_quality`, `load_calib`
- Produces: 위 6개 시나리오 키와 `samples/stack_calib.json`. spec의 `quality_good`/`quality_defect`는 `tray_post_sinter`의 객체별 quality 픽스처가 대신한다(가운데 균열 크라운 = 불량, 나머지 = 양품).

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
SCEN = {"tray_pre_sinter", "tray_post_sinter", "hand_in_chamber", "stack_ok", "stack_too_tall", "stack_off_seat"}

def test_scenario_set(): assert set(STORE.keys()) == SCEN

@pytest.mark.parametrize("key", sorted(SCEN))
def test_fixture_matches_source_and_contract(key):   # 이미지 실제 크기로 Frame을 만들고 out_of_frame_issues == []
    ...

def test_post_sinter_has_exactly_one_defect():
    fx = STORE.get("tray_post_sinter")
    verdicts = {i: judge_quality(q).verdict for i, q in fx.quality.items()}
    assert list(verdicts.values()).count("defect") == 1
    assert "균열" in judge_quality(fx.quality[next(i for i, v in verdicts.items() if v == "defect")]).reasons

def test_hand_scenario_alerts():
    assert summarize_detection(STORE.get("hand_in_chamber").detection).hand_alert

def test_tray_scenarios_do_not_alert():
    for k in ("tray_pre_sinter", "tray_post_sinter"):
        assert not summarize_detection(STORE.get(k).detection).hand_alert

@pytest.mark.parametrize("key,status", [("stack_ok","ok"), ("stack_too_tall","too_tall"), ("stack_off_seat","off_seat")])
def test_stack_scenarios_judge_as_named(key, status):
    assert judge_stack(STORE.get(key).stack_height, load_calib(SAMPLES / "stack_calib.json")).status == status
```

- [ ] **Step 2: 실패 확인** — `uv run pytest tests/samples -q` FAIL
- [ ] **Step 3: 소스 이미지를 만든다**

- `tray_post_sinter/source.png`는 `docs/reference/sample-tray.png`를 복사한다.
- 나머지는 `scripts/extract_samples.sh`로 `docs/reference/demo.mp4`에서 프레임을 뽑아(`ffmpeg -ss <t> -frames:v 1`) **카메라 영역만 크롭**한 뒤 1280×720으로 맞춘다.
  - 대상 시간: 검출 0:07(소성 전), 0:13(손), 적층 0:48(정상), 0:57(TOO TALL), 1:12(위치 이탈)
  - 크롭 좌표는 프레임을 직접 보고 정해 스크립트에 상수로 적는다.
- `samples/README.md`에 두 가지를 적는다.
  - 임시 소스에는 기존 오버레이가 박혀 있으며, 클라이언트 원본(오버레이 없음)이 오면 `source.*`를 교체하고 좌표만 다시 라벨링하면 된다는 점.
  - 원본 요청 목록(spec 7장).

- [ ] **Step 4: 픽스처를 라벨링한다**

이미지를 보고 보철물·손 박스와 도가니 단별 폴리곤(4~8점)을 적는다.

`stack_calib.json` 기준:
- 위험선: 도가니 위쪽 호를 따라 5점
- `px_per_mm=0.6`, `seat_tolerance_px=6`
- `seat_baseline_y`: 받침 윗면

이미지를 보고 각 시나리오가 테스트의 판정을 내도록 값을 맞춘다. 영상 수치(정상 −15px, TOO TALL +74px, 이탈 u+8.7 v+15.1)에 가깝게 맞춘다.

- [ ] **Step 5: 통과 확인** — `uv run pytest -q` 전부 PASS
- [ ] **Step 6: 커밋한다** — `git add samples scripts backend/tests/samples && git commit -m "feat: demo samples, fixtures and stack calibration"`

---

### Task 6: 스케줄 모델 + 소성로 시뮬레이터

**Files:**
- Create: `backend/app/furnace/__init__.py`, `schedule.py`, `simulator.py`
- Test: `backend/tests/furnace/test_schedule.py`, `test_simulator.py`

**Interfaces:**
- Produces (`schedule.py`):
  - `Stage(name: str, kind: Literal["dry","heat","cool","open"], target_c: float (≤1560), rate_c_per_min: float | None, hold_min: float = 0)`
    - dry는 hold만 있다.
    - open은 자연 냉각(20°C/분)으로 target까지 내려간 뒤 종료한다.
  - `Schedule(id: int | None, name: str, folder: str = "", favorite: bool = False, stages: list[Stage])`
  - `total_minutes(stages, ambient_c=25.0) -> float`, `max_temp(stages) -> float`, `heat_stage_count(stages) -> int`
  - `ZIRCONIA_1530: Schedule` — 건조(dry, 10, None, 0) / 가열 1(heat, 900, 20, 0) / 가열 2(heat, 1530, 5, 120) / 냉각 1(cool, 900, 15, 0) / 냉각 2(cool, 300, 20, 0) / 오픈 온도(open, 300, None, 0)
- Produces (`simulator.py`):
  - `FurnaceState` (pydantic):
    - 상태: `status: Literal["idle","running","paused","stopped","done","cleaning","night","vacuum_test"]`
    - 스케줄: `schedule_id`, `schedule_name`, `stage_index`, `stage_name`, `next_stage_name`, `stage_target_c`, `stage_rate`, `stage_hold_s`
    - 온도·시간: `temp_c` (보정 포함 표시값), `setpoint_c`, `elapsed_s`, `total_s`, `remaining_s`, `progress` (0~1)
    - 장치: `lift: Literal["up","down","moving_up","moving_down"]`, `vacuum_pct`
    - `history: list[tuple[float, float]]`
  - `FurnaceSimulator(*, ambient_c=25.0, rng: random.Random | None = None, noise_c=0.5, tau_s=30.0, lift_travel_s=3.0)`
    - 속성: `state -> FurnaceState`
    - 스케줄 제어: `start(schedule: Schedule)`, `pause()`, `resume()`, `stop()`, `skip_stage()`
    - 특수 운전: `start_cleaning(target_c=600, hold_min=30)`, `start_night(hold_c: float)`, `start_vacuum_test(duration_s=60)`
    - 장치·설정: `lift(action: Literal["up","down","stop"])`, `set_temp_offset(c: float)`, `set_idle_temp(c: float)`
    - 시간 진행: `step(dt_s: float)`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
def test_zirconia_total():  assert total_minutes(ZIRCONIA_1530.stages) == pytest.approx(361.75)
def test_max_and_heat_count():
    assert (max_temp(ZIRCONIA_1530.stages), heat_stage_count(ZIRCONIA_1530.stages)) == (1530, 2)
def test_target_limit():
    with pytest.raises(ValidationError): Stage(name="x", kind="heat", target_c=1561, rate_c_per_min=5)

def run(sim, dt, until=8 * 3600):
    seen = []
    while sim.state.status == "running" and sim.state.elapsed_s < until:
        sim.step(dt)
        if not seen or seen[-1] != sim.state.stage_name: seen.append(sim.state.stage_name)
    return seen

ORDER = ["건조", "가열 1", "가열 2", "냉각 1", "냉각 2", "오픈 온도"]

def test_full_run_dt_60():
    sim = FurnaceSimulator(rng=random.Random(0)); sim.start(ZIRCONIA_1530)
    assert run(sim, 60) == ORDER and sim.state.status == "done"
    assert sim.state.elapsed_s / 60 == pytest.approx(361.75, rel=0.02)

def test_large_dt_visits_all_stages_in_order():
    sim = FurnaceSimulator(rng=random.Random(0)); sim.start(ZIRCONIA_1530)
    assert run(sim, 600) == ORDER and sim.state.status == "done"

def test_pause_freezes_elapsed():
    sim = started(); sim.step(120); sim.pause(); e = sim.state.elapsed_s; sim.step(300)
    assert sim.state.elapsed_s == e and sim.state.status == "paused"

def test_stop_cools_toward_ambient():
    sim = started(); sim.step(3600); sim.stop(); t = sim.state.temp_c; sim.step(600)
    assert sim.state.status == "stopped" and sim.state.temp_c < t

def test_offset_applies_to_display():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0); sim.set_temp_offset(10)
    assert sim.state.temp_c == pytest.approx(35)

def test_remaining_and_progress():
    sim = started(); sim.step(3600)
    assert sim.state.remaining_s == pytest.approx(sim.state.total_s - sim.state.elapsed_s)
    assert 0 < sim.state.progress < 1

def test_lift_moves_then_arrives():
    sim = FurnaceSimulator(); sim.lift("down"); assert sim.state.lift == "moving_down"
    sim.step(3.0); assert sim.state.lift == "down"

def test_skip_stage():
    sim = started(); sim.skip_stage(); assert sim.state.stage_name == "가열 1"

def test_done_holds_idle_temp():
    sim = FurnaceSimulator(rng=random.Random(0), noise_c=0); sim.set_idle_temp(300); sim.start(ZIRCONIA_1530)
    run(sim, 600); sim.step(3600); assert sim.state.setpoint_c == 300

def test_history_sampled_every_60s_and_capped():
    sim = started(); sim.step(600); assert len(sim.state.history) == 11   # t=0..600
```

- [ ] **Step 2: 실패 확인** — `uv run pytest tests/furnace -q` FAIL

- [ ] **Step 3: 구현한다**

시간 진행:
- `step(dt)`은 내부에서 ≤10초 하위 스텝으로 나눠 진행한다.
- running이 아닐 때도 온도와 리프트는 계속 움직이지만 `elapsed_s`는 running일 때만 증가한다.

온도 모델:
- 단계 setpoint를 `rate`로 선형 이동한다.
- 목표 도달 후 hold 시간이 끝나면 다음 단계로 넘어간다.
- 실제 온도는 `temp += (setpoint - temp) * (1 - exp(-dt / tau_s)) + gauss(0, noise_c)`로 따라간다.
- **단계 전환은 setpoint 기준**으로 판단한다. 그래야 총 시간이 `total_minutes`와 맞는다.
- `total_s`는 `total_minutes * 60`이다.

상태별 동작:
- idle과 stopped는 setpoint가 ambient다. done은 idle temp다.
- cleaning은 600까지 가열한 뒤 30분 유지하고 idle로 돌아간다. 이때 `elapsed_s`는 cleaning 경과 시간으로 쓴다.
- night는 hold_c를 유지한다.
- vacuum_test는 `vacuum_pct`를 0→98%까지 `duration_s` 동안 올린 뒤 idle로 돌아간다.

history는 60초마다 기록하고 최대 1000개로 자른다.

- [ ] **Step 4: 통과 확인** — `uv run pytest -q` 전부 PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: schedule model and furnace simulator"`

---

### Task 7: 저장소(SQLite) — 스케줄, 설정, 콘텐츠허브

**Files:**
- Create: `backend/app/store/__init__.py`, `db.py`, `schedules.py`, `settings.py`, `seeds.py`, `contenthub.py`
- Test: `backend/tests/store/test_schedules.py`, `test_settings.py`, `test_contenthub.py`

**Interfaces:**
- Consumes: Task 6 `Schedule`, `Stage`, `ZIRCONIA_1530`
- Produces:
  - `make_engine(url: str = "sqlite:///./furnace.db")`, `init_db(engine, seed: bool = True)`
  - `ScheduleRepo(engine)`: `list() -> list[Schedule]`, `get(id) -> Schedule | None`, `create(s) -> Schedule`, `update(id, s) -> Schedule`, `delete(id) -> None`, `set_favorite(id, fav: bool) -> Schedule`
  - `DeviceSettings` (pydantic)
    - 온도: `idle_temp_c=300 (300–600)`, `night_hold_c=100 (100–300)`, `tray_limit_c=400 (250–500)`, `temp_offset_c=0 (−100–100)`
    - 세이프모드: `safe_mode: SafeMode(enabled=False, wait_min=30 (5–720))`
    - 시스템: `language: Literal["ko","en","zh","vi","ru"]="ko"`, `volume=66 (0–100)`, `voice_guide=True`, `voice_command=False`, `wifi_enabled=True`
    - 등록 정보: `device_alias=""`, `install_location=""`
  - `SettingsRepo(engine)`: `get() -> DeviceSettings`, `update(patch: dict) -> DeviceSettings` (중첩 병합 후 검증. 범위 밖이면 `ValidationError`)
  - `ContentPreset(id: str, brand: str, product: str, label: str, stages: list[Stage])`, `PRESETS`, `search_presets(q: str = "", brand: str | None = None) -> list[ContentPreset]`, `download_preset(repo, preset_id) -> Schedule` (folder "콘텐츠허브")
  - 시드
    - 스케줄 4개: "지르코니아 표준 1530"(즐겨찾기), "지르코니아 스피드 1500"(즐겨찾기), "고투명 1500", 폴더 "제조사 예시"의 "제조사 예시 1450"
    - 프리셋 3개: Kuraray KATANA Zirconia HT, 3M Lava Esthetic, Dentsply Cercon xt ML (각 "표준 소성")
    - 브랜드 필터는 3M, Dentsply, Ivoclar, Kuraray

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
def test_seed(repo): assert [s.favorite for s in repo.list()].count(True) == 2 and len(repo.list()) == 4
def test_crud_roundtrip(repo):
    s = repo.create(Schedule(id=None, name="새 스케줄", stages=ZIRCONIA_1530.stages))
    assert repo.get(s.id).stages == ZIRCONIA_1530.stages
    repo.delete(s.id); assert repo.get(s.id) is None
def test_settings_defaults(srepo): assert srepo.get().tray_limit_c == 400
def test_settings_patch_nested(srepo):
    assert srepo.update({"safe_mode": {"enabled": True}}).safe_mode == SafeMode(enabled=True, wait_min=30)
def test_settings_range(srepo):
    with pytest.raises(ValidationError): srepo.update({"idle_temp_c": 650})
def test_search_by_brand(): assert [p.brand for p in search_presets(brand="3M")] == ["3M"]
def test_search_by_text(): assert search_presets(q="katana")[0].brand == "Kuraray"
def test_download_adds_schedule(repo):
    s = download_preset(repo, PRESETS[0].id); assert s.folder == "콘텐츠허브" and repo.get(s.id)
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

`ScheduleRow(id, name, folder, favorite, stages_json)`, `SettingsRow(id=1, data_json)`. 프리셋 단계 값은 지르코니아 일반 범위(최고 1450–1560°C, 유지 30–120분)에서 임의로 정한다.

- [ ] **Step 4: 통과 확인** — `uv run pytest -q` 전부 PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: sqlite stores for schedules, settings and content hub"`

---

### Task 8: 안전 인터록 + 카메라 매니저 + VisionService + 시연 제어

**Files:**
- Create: `backend/app/safety/__init__.py`, `interlock.py`, `backend/app/camera/manager.py`, `backend/app/vision/service.py`, `backend/app/demo.py`
- Test: `backend/tests/safety/test_interlock.py`, `backend/tests/vision/test_service.py`, `backend/tests/test_demo.py`

**Interfaces:**
- Consumes: Task 2 `FileSource`, `FixtureStore`, `VisionModels`, `crop`. Task 3 domain 함수, `StackCalib`. Task 6 `FurnaceState`. Task 7 `DeviceSettings`
- Produces:
  - `Decision(allowed: bool, reason: str | None = None, notice: str | None = None)`
  - `check_lift(action, state: FurnaceState, settings: DeviceSettings, hand_alert: bool) -> Decision`
    - 손 경보 중에는 up/down 거부: "손이 감지되어 리프트를 움직일 수 없습니다"
    - down은 `temp_c > tray_limit_c`이면 거부: "온도가 {tray_limit_c}°C 이하로 내려가야 트레이를 내릴 수 있습니다"
    - stop은 항상 허용
  - `check_schedule_start(state, stack: StackJudgement | None) -> Decision`
    - running/paused면 거부: "이미 실행 중인 스케줄이 있습니다"
    - too_tall/off_seat면 거부: 판정의 `message`
    - stack이 None이면 허용하고 notice: "적층 높이를 아직 확인하지 않았습니다"
  - `CameraManager(store: FixtureStore, samples_dir: Path)`: `use(key)`, `current_key`, `read() -> Frame`, `remember(frame)`, `get_frame(frame_id) -> Frame | None` (최근 10장)
  - `VisionEvent` (pydantic):
    - `mode: Literal["detection","quality","stack_height"]`
    - `result: VisionResult | None`
    - `judgement: DetectionSummary | QualityVerdict | StackJudgement | None`
    - `error: str | None`
    - `frame_id: str`
  - `VisionService(models, camera, calib, broadcast: Callable[[dict], Awaitable[None]], hand_interval_s=1.0)`
    - 속성: `hand_alert: bool`, `latest: dict[str, VisionEvent]`
    - 실행: `async run(mode, target_object_id: int | None = None) -> VisionEvent`, `async hand_watch_once()`
    - 루프: `start()`, `async stop()`
  - 브로드캐스트 메시지 형식: `{"type": "vision", "data": VisionEvent}`, `{"type": "alarm", "data": {"hand": bool}}`
  - `DemoController(camera, vision, runtime_speed: Callable[[float], None], skip_stage: Callable[[], None])`: `scenarios() -> list[str]`, `set_scenario(key)` (카메라 교체 + `vision.latest` 비우기), `set_speed(factor)` (허용값 1, 10, 60, 600. 그 외 `ValueError`), `skip()`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```python
def test_lift_blocked_by_hand(): assert not check_lift("up", idle_state(), DeviceSettings(), True).allowed
def test_lift_down_blocked_when_hot():
    d = check_lift("down", idle_state(temp=600), DeviceSettings(), False)
    assert d.reason == "온도가 400°C 이하로 내려가야 트레이를 내릴 수 있습니다"
def test_lift_stop_always_allowed(): assert check_lift("stop", idle_state(temp=1500), DeviceSettings(), True).allowed
def test_start_blocked_by_too_tall(): assert not check_schedule_start(idle_state(), judgement("too_tall")).allowed
def test_start_without_stack_has_notice():
    assert check_schedule_start(idle_state(), None).notice == "적층 높이를 아직 확인하지 않았습니다"

async def test_hand_alert_broadcasts_only_on_change(service, sent, demo):
    demo.set_scenario("hand_in_chamber"); await service.hand_watch_once(); await service.hand_watch_once()
    demo.set_scenario("tray_pre_sinter"); await service.hand_watch_once()
    assert [m["data"]["hand"] for m in sent if m["type"] == "alarm"] == [True, False]

async def test_invalid_model_output_emits_error_and_keeps_state(service_with(BadDetector)):  # bbox 프레임 밖
    service.hand_alert = True
    ev = await service.run("detection")
    assert ev.error == "모델 응답 오류" and service.hand_alert is True

async def test_quality_crops_detected_object(service, demo):
    demo.set_scenario("tray_post_sinter"); await service.run("detection")
    defect_id = <fixture의 불량 객체 id>
    ev = await service.run("quality", target_object_id=defect_id)
    assert ev.judgement.verdict == "defect" and ev.result.output.target_object_id == defect_id

async def test_quality_missing_target(service):
    assert (await service.run("quality", target_object_id=999)).error == "대상을 찾을 수 없습니다"

async def test_stack_uses_calib(service, demo):
    demo.set_scenario("stack_too_tall"); assert (await service.run("stack_height")).judgement.status == "too_tall"

async def test_frame_is_retrievable(service):
    ev = await service.run("detection"); assert service.camera.get_frame(ev.frame_id) is not None

def test_speed_values(demo):
    with pytest.raises(ValueError): demo.set_speed(5)
```

테스트는 `samples/`의 실제 픽스처, `latency_s=(0, 0)`, `jitter=0`을 쓴다.

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

추론은 `asyncio.to_thread`로 돌린다. `inference_ms`는 실제로 걸린 시간을 잰다.

`ValidationError`, `ModelResponseError`, `out_of_frame_issues`가 비지 않은 경우는 모두 오류 이벤트로 바꾼다. 이때 `hand_alert`와 `latest`는 바꾸지 않는다.

quality 모드는 대상 bbox를 `latest["detection"]`에서 찾는다. 없으면 detection을 먼저 실행한다.

- [ ] **Step 4: 통과 확인** — `uv run pytest -q` 전부 PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: safety interlocks, vision service and demo controller"`

---

### Task 9: API 라우터 + 런타임 루프 + WebSocket + 기본 인증

**Files:**
- Create: `backend/app/config.py`, `backend/app/runtime.py`, `backend/app/api/__init__.py`, `furnace.py`, `schedules.py`, `settings.py`, `vision.py`, `system.py`, `demo.py`, `ws.py`, `backend/app/auth.py`, `backend/config.yaml`
- Modify: `backend/app/main.py`
- Test: `backend/tests/api/test_furnace_api.py`, `test_schedules_api.py`, `test_settings_api.py`, `test_vision_api.py`, `test_system_api.py`, `test_demo_auth.py`, `test_ws.py`

**Interfaces:**
- Consumes: Task 2·3·6·7·8 전부
- Produces:
  - `AppConfig` (pydantic-settings): `db_url`, `samples_dir`, `calib_path`, `vision: VisionConfig`, `demo_panel: bool` (env `DEMO_PANEL`), `basic_auth_user/pass`, `static_dir: Path | None`, `start_loops: bool = True`
  - `Runtime`:
    - 소유 객체: `sim`, `schedules`, `settings`, `vision`, `camera`, `demo`, `hub` (WS 연결 집합)
    - 상태: `speed`
    - 메서드: `tick(real_dt: float)` (sim.step(real_dt*speed) + 세이프모드 검사), `touch()` (마지막 조작 시각 갱신)
    - 의존성: `now: Callable[[], float]`
  - REST 엔드포인트 (모두 `/api` 아래. 거부 시 409 `{"detail": <reason>}`)
    - 소성로
      - `GET /furnace/state`
      - `POST /furnace/start {schedule_id}` → `{state, notice}`
      - `POST /furnace/pause|resume|stop`
      - `POST /furnace/lift {action}`
      - `POST /furnace/cleaning/start`, `/furnace/night/start`, `/furnace/vacuum/start`
    - 스케줄
      - `GET|POST /schedules`, `GET|PUT|DELETE /schedules/{id}`, `POST /schedules/{id}/favorite {favorite}`
      - 실행 중인 스케줄을 PUT/DELETE하면 409 "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"
    - 콘텐츠허브: `GET /contenthub?q=&brand=`, `POST /contenthub/{id}/download`
    - 설정: `GET /settings`, `PATCH /settings` (범위 밖이면 422). 반영 후 sim에 offset과 idle temp를 적용한다
    - 비전
      - `POST /vision/run {mode, target_object_id?}` → `VisionEvent`
      - `GET /vision/latest`
      - `GET /vision/frames/{frame_id}.jpg` (없으면 404)
      - `GET /vision/calib`
      - `GET /vision/models` (각 슬롯의 ModelInfo)
    - 시스템
      - `GET /system/device` (spec 장치 정보 고정값)
      - `GET /system/networks`, `POST /system/networks/rescan`, `POST /system/networks/connect {ssid, password?}`, `POST /system/networks/disconnect`
      - `POST /system/update/check` → `{"latest": true, "message": "최신 상태입니다"}`
      - `POST /system/reset` → `{"ok": true}`
      - `POST /system/register {email, password, alias, location}` (비밀번호는 저장하지 않음)
      - `POST /system/usb-import` → 스케줄 "USB 가져온 스케줄" 생성
      - `POST /camera/reconnect`
    - 시연: `GET /demo/scenarios`, `POST /demo/scenario {name}`, `POST /demo/speed {factor}`, `POST /demo/skip-stage` — `demo_panel=False`이면 404
    - 스키마 노출용: `GET /api/ws-schema` (WsMessage 유니언을 응답 모델로 노출)
  - WebSocket `/ws`. `WsMessage` 형식
    - `{"type": "furnace", "data": FurnaceState}`: 1초마다
    - `{"type": "vision", ...}`, `{"type": "alarm", ...}`: Task 8 형식
    - `{"type": "hello", "data": {"hand": bool, "speed": float}}`: 접속 직후 1회

- [ ] **Step 1: 실패하는 테스트를 작성한다** (`create_app(AppConfig(db_url="sqlite://", start_loops=False, ...))`, 시간 진행은 `runtime.tick()`으로)

```python
def test_start_and_state(client, rt):
    assert client.post("/api/furnace/start", json={"schedule_id": 1}).status_code == 200
    rt.tick(1.0); assert client.get("/api/furnace/state").json()["status"] == "running"
def test_start_blocked_by_stack(client, demo_on):
    client.post("/api/demo/scenario", json={"name": "stack_too_tall"})
    client.post("/api/vision/run", json={"mode": "stack_height"})
    r = client.post("/api/furnace/start", json={"schedule_id": 1})
    assert r.status_code == 409 and r.json()["detail"] == "위험선을 넘었습니다 — 적층을 낮추세요"
def test_lift_blocked_by_hand(client, rt):
    rt.vision.hand_alert = True
    assert client.post("/api/furnace/lift", json={"action": "up"}).json()["detail"] == "손이 감지되어 리프트를 움직일 수 없습니다"
def test_cannot_delete_running_schedule(client):
    client.post("/api/furnace/start", json={"schedule_id": 1})
    r = client.delete("/api/schedules/1"); assert r.status_code == 409
    assert r.json()["detail"] == "실행 중인 스케줄은 수정하거나 삭제할 수 없습니다"
def test_settings_out_of_range(client): assert client.patch("/api/settings", json={"tray_limit_c": 600}).status_code == 422
def test_offset_reflects_in_state(client, rt):
    client.patch("/api/settings", json={"temp_offset_c": 10}); rt.tick(0)
    assert client.get("/api/furnace/state").json()["temp_c"] == pytest.approx(35, abs=2)
def test_frame_jpeg(client):
    ev = client.post("/api/vision/run", json={"mode": "detection"}).json()
    r = client.get(f"/api/vision/frames/{ev['frame_id']}.jpg"); assert r.headers["content-type"] == "image/jpeg"
def test_demo_hidden_without_flag(client_no_demo): assert client_no_demo.get("/api/demo/scenarios").status_code == 404
def test_basic_auth(client_auth):
    assert client_auth.get("/api/health").status_code == 401
    assert client_auth.get("/api/health", auth=("u", "p")).status_code == 200
def test_safe_mode_lowers_lift(client, rt, fake_now):
    client.patch("/api/settings", json={"safe_mode": {"enabled": True, "wait_min": 5}})
    fake_now.advance(5 * 60); rt.tick(1); rt.tick(3)
    assert client.get("/api/furnace/state").json()["lift"] == "down"
def test_ws_hello_and_furnace(client, rt):
    with client.websocket_connect("/ws") as ws:
        assert ws.receive_json()["type"] == "hello"; rt.tick(1)   # tick이 브로드캐스트를 큐에 넣음
        assert ws.receive_json()["type"] == "furnace"
def test_usb_import(client): assert client.post("/api/system/usb-import").json()["name"] == "USB 가져온 스케줄"
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

- lifespan에서 `start_loops`가 참이면 두 루프를 시작한다.
  - 1초 틱 루프: `rt.tick(1.0)`
  - `vision.start()`
- `static_dir`가 있으면 `/`에 SPA 정적 파일을 서빙하고, 모르는 경로는 `index.html`로 보낸다.
- 기본 인증은 미들웨어로 건다. `/ws`는 쿼리 `?auth=` 또는 헤더를 받는다.
- 모든 명령 엔드포인트는 `rt.touch()`를 호출한다.

- [ ] **Step 4: 통과 확인** — `uv run pytest -q` 전부 PASS. 이어서 `uv run python -m app.export_schemas`로 `docs/contracts/openapi.json`을 갱신한다.
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: REST API, runtime loop, websocket and basic auth"`

---

### Task 10: 프론트엔드 골격 — 스테이지, 테마, 레이아웃, API·WS, 공통 컴포넌트

**Files:**
- Create: `frontend/` (Vite react-ts), `vite.config.ts` (`/api`, `/ws` → `localhost:8000` 프록시)
- Create: `src/main.tsx`, `src/app/App.tsx`, `src/app/routes.tsx`, `src/stage/Stage.tsx`, `src/stage/stageScale.ts`, `src/theme/tokens.css`
- Create: `src/layout/TopBar.tsx`, `src/layout/SettingsLayout.tsx`, `src/layout/settingsTabs.ts`
- Create: `src/api/client.ts`, `src/api/schema.d.ts` (생성물), `src/api/useLiveSocket.ts`, `src/store/live.ts`
- Create: `src/components/{Button,Card,Toggle,NumberStepper,Modal,TabRow,Toast}.tsx`
- Test: `src/stage/stageScale.test.ts`, `src/components/NumberStepper.test.tsx`, `src/api/useLiveSocket.test.ts`, `src/layout/TopBar.test.tsx`

**Interfaces:**
- Consumes: `docs/contracts/openapi.json` (`npm run gen:api` = `openapi-typescript ../docs/contracts/openapi.json -o src/api/schema.d.ts`)
- Produces:
  - `stageScale(w: number, h: number) -> { scale: number; offsetX: number; offsetY: number }` (기준 1280×800)
  - `api.get<T>(path)`, `api.post<T>(path, body?)`, `api.patch<T>(path, body)`, `api.del(path)`
    - 실패 시 `ApiError(status, detail: string)`를 throw한다.
    - `detail`은 서버의 `detail` 문자열이고, 422면 "입력 범위를 확인하세요"다.
  - `useLive` (zustand)
    - 서버 상태: `furnace: FurnaceState | null`, `handAlert: boolean`, `vision: Partial<Record<Mode, VisionEvent>>`, `speed: number`
    - 연결: `connection: "connecting" | "open" | "closed"`
  - `useLiveSocket(url = "/ws")` — 메시지 타입별로 스토어를 갱신하고, 끊기면 1, 2, 4, 8, 10, 10…초 간격으로 재연결한다
  - `SETTINGS_TABS: {key, label, path}[]` 순서:
    - 1행: 콘텐츠허브(contenthub), 시스템 설정(system), 카메라(camera), 네트워크(network), 온도보정(tempcal), 세이프모드(safemode)
    - 2행 이후: 트레이(tray), 가마청소(cleaning), 유휴온도(idletemp), 진공 테스트(vacuum), 나이트모드(night), 장치 정보(device), 제품 등록(register), 소프트웨어 업데이트(update)
  - 라우트: `/`, `/schedule`, `/schedule/new`, `/schedule/:id/edit`, `/settings/:tab`
  - `SettingsLayout({title, subtitle, children})` — 제목, 부제, `‹ 닫기`(홈으로), 가로 스크롤 `TabRow`
  - `NumberStepper({value, min, max, step, unit, onChange})` — −/+ 버튼과 직접 입력. 범위로 클램프한다
  - `Toggle`, `Modal({open, title, children, actions})`, `Toast` (`toast(msg, tone)` 전역 함수)
  - TopBar 구성 (스크린샷 상단 바)
    - 탭: 홈 / 스케줄 / 설정
    - 연결 표시: 초록 점 "연결됨" / 빨간 점 "연결 끊김"
    - 현재 스케줄 이름, 현재 온도 정수 "°C", 현재 시각 "오후 4:41" 형식

- [ ] **Step 1: 프로젝트를 만든다**

`npm create vite@latest frontend -- --template react-ts`로 만들고 아래를 설치한다.
- 의존성: react-router-dom, zustand, @tanstack/react-query, recharts, pretendard, qrcode.react
- dev 의존성: openapi-typescript, vitest, jsdom, @testing-library/react, @testing-library/user-event, @playwright/test

`npm run gen:api`를 실행한다.

- [ ] **Step 2: 실패하는 테스트를 작성한다**

```ts
test("stageScale fits 1920x1080", () =>
  expect(stageScale(1920, 1080)).toEqual({ scale: 1.35, offsetX: 96, offsetY: 0 }));
test("stageScale fits narrow window", () =>
  expect(stageScale(1280, 1000)).toEqual({ scale: 1, offsetX: 0, offsetY: 100 }));
test("stepper clamps at max", async () => {
  const onChange = vi.fn(); render(<NumberStepper value={600} min={300} max={600} step={10} unit="°C" onChange={onChange} />);
  await user.click(screen.getByRole("button", { name: "+" })); expect(onChange).not.toHaveBeenCalled();
});
test("stepper typed value clamps to min", ...)  // 직접 입력 250 → onChange(300)
test("socket reconnects with backoff", () => {   // vi.useFakeTimers + MockWebSocket
  // close → connection "closed"; 999ms에는 재연결 없음, 1000ms에 새 소켓; 다시 close → 2000ms
});
test("socket routes alarm message", ...)         // {"type":"alarm","data":{"hand":true}} → useLive.getState().handAlert === true
test("TopBar shows disconnected", ...)           // connection "closed" → "연결 끊김"
```

- [ ] **Step 3: 실패 확인** — `cd frontend && npx vitest run` FAIL

- [ ] **Step 4: 구현한다**

- `Stage`는 `window` 크기를 구독해 1280×800 div에 `transform: scale()`을 적용하고, `position:absolute`로 중앙에 둔다. body 배경은 테마 배경색이다.
- `tokens.css`는 스크린샷에서 색을 추출해 정한다.
  - 배경 `#0B1118`, 카드 `#111A23`, 테두리 `#1E2A36`
  - 강조색 청록 `#2DD4BF`, 경고 빨강 `#EF4444`, 주황 `#F59E0B`, 초록 `#22C55E`
  - 본문 `#E6EDF3`, 보조 `#8B98A5`
- 설정 페이지 자리는 비워 두고 `/settings/:tab`에서 탭별 컴포넌트를 매핑할 레지스트리(`src/pages/settings/index.ts`)를 만든다.

- [ ] **Step 5: 통과 확인** — `npx vitest run` PASS. `npm run build`가 성공해야 한다.
- [ ] **Step 6: 커밋한다** — `git add frontend && git commit -m "feat: frontend skeleton with stage scaling, layout, api and live socket"`

---

### Task 11: 홈 화면 + 시작 확인·전체 단계 모달 + 전역 손 경보 배너 (020, 021, 018, 019)

**Files:**
- Create: `src/domain/profile.ts`, `src/pages/home/HomePage.tsx`, `FurnaceIllustration.tsx`, `TempChart.tsx`, `StagePanel.tsx`, `LiftControls.tsx`, `src/pages/home/StartConfirmModal.tsx`, `ProtocolModal.tsx`, `src/layout/HandAlarmBanner.tsx`, `src/layout/beep.ts`
- Test: `src/domain/profile.test.ts`, `src/pages/home/StartConfirmModal.test.tsx`, `src/layout/HandAlarmBanner.test.tsx`, `src/pages/home/HomePage.test.tsx`

**Interfaces:**
- Consumes: Task 10 `useLive`, `api`, `Modal`, `toast`. 백엔드 `/api/furnace/*`, `/api/schedules/{id}`
- Produces:
  - `profilePoints(stages: Stage[], ambient = 25) -> {tMin: number; c: number}[]` (백엔드 `total_minutes`와 같은 규칙)
  - `formatHMS(seconds) -> "06:02:30"`
  - `<StartConfirmModal open seconds={5} onConfirm onCancel />` — "확인 (5)"에서 카운트다운하고 0이 되면 자동 확정
  - `<ProtocolModal schedule open onClose />` — 표 열은 항목명 / 온도 / 속도 / 유지시간
  - `<LiftControls />` — 내리기 / 멈추기 / 올리기. 409면 `toast(detail, "danger")`. 카메라 화면도 재사용한다
  - `<HandAlarmBanner />` — App 최상단에 두고 `handAlert`일 때 "경보 — 손 감지 · 챔버 안에 손이 있습니다 — 안전을 확인하세요"를 띄운다. 1초 간격 비프를 내고, 해제되면 사라진다

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("zirconia profile", () => { const p = profilePoints(ZIRCONIA_STAGES);
  expect(p.at(-1)!.tMin).toBeCloseTo(361.75); expect(Math.max(...p.map(x => x.c))).toBe(1530); });
test("formatHMS", () => expect(formatHMS(21750)).toBe("06:02:30"));
test("confirm auto-fires after 5s", () => { vi.useFakeTimers(); const ok = vi.fn();
  render(<StartConfirmModal open seconds={5} onConfirm={ok} onCancel={() => {}} />);
  expect(screen.getByRole("button", { name: "확인 (5)" })); act(() => vi.advanceTimersByTime(5000)); expect(ok).toHaveBeenCalledOnce(); });
test("banner follows handAlert", () => { useLive.setState({ handAlert: true }); render(<HandAlarmBanner />);
  expect(screen.getByText("경보 — 손 감지")); act(() => useLive.setState({ handAlert: false }));
  expect(screen.queryByText("경보 — 손 감지")).toBeNull(); });
test("home shows server refusal", async () => { /* api.post가 ApiError(409, "위험선을 넘었습니다 — 적층을 낮추세요")를 throw → 토스트에 그 문구 */ });
test("home idle shows 시작 대기 and 스케줄 시작", ...);
test("home running shows 가열 중 and remaining time", ...);
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

스크린샷 020·021과 같은 배치로 만든다.

- 상단 카드: 스케줄 이름, 현재 온도(주황 큰 숫자), 남은 시간
- 좌측: 장비 그림과 상태 뱃지(시작 대기 / 가열 중 / 냉각 중 / 일시정지 / 완료), 온도창, LiftControls, 정지·스케줄 시작
- 우측 그래프: 목표 프로파일은 점선, 현재 온도는 주황 실선이다. 진행 구간을 음영으로 칠하고 "전체 진행률 33%"를 표시한다. x축은 "1:40:00" 형식이다.
- 하단: 현재 단계 카드(목표 온도 / 속도 / 유지시간), "다음 ↓ 냉각 (1)", `전체 단계` 버튼 → ProtocolModal

스케줄 시작 흐름: 확인 모달 → `POST /api/furnace/start`. 응답에 `notice`가 있으면 info 토스트를 띄운다.

- [ ] **Step 4: 통과 확인** — `npx vitest run` PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: home screen, start/protocol modals and global hand alarm"`

---

### Task 12: 카메라 / AI 비전 화면 (014 + 영상 3모드)

**Files:**
- Create: `src/pages/settings/camera/CameraPage.tsx`, `ModeTabs.tsx`, `FrameView.tsx`, `DetectionOverlay.tsx`, `DetectionPanel.tsx`, `QualityView.tsx`, `StackOverlay.tsx`, `StackPanel.tsx`, `CameraStatusCard.tsx`, `visionFormat.ts`, `colors.ts`, `useVisionRunner.ts`
- Test: `visionFormat.test.ts`, `DetectionPanel.test.tsx`, `StackPanel.test.tsx`, `QualityView.test.tsx`, `useVisionRunner.test.ts`

**Interfaces:**
- Consumes: `/api/vision/run`, `/api/vision/latest`, `/api/vision/frames/{id}.jpg`, `/api/vision/calib`, `/api/vision/models`. Task 11 `LiftControls`. Task 10 `useLive().vision`
- Produces:
  - `CLASS_COLORS`: single_pre `#3B82F6`, single_post `#22C55E`, bridge_pre `#F59E0B`, bridge_post `#EAB308`, hand `#EF4444`. `TIER_COLORS = ["#A78BFA", "#2DD4BF", "#BEF264", "#F9A8D4"]`
  - `COUNT_ROWS`: 단일 보철 · 소성 전 / 단일 보철 · 소성 후 / 브릿지 · 소성 전 / 브릿지 · 소성 후 / 손 (안전 경보) — 각각 counts 키
  - `formatLineDelta(overPx: number, overMm: number | null) -> string`
    - `overPx > 0` → "넘음 · +74 px (~123.3 mm)"
    - 그 외 → "선 아래 · -15 px"
  - `formatSeat(o: SeatOffset, status) -> "OK u +2.3 v +1.7" | "OFF SEAT u +8.7 v +15.1"`
  - `useVisionRunner(mode, {continuous: boolean, targetId?: number})` — continuous면 1초마다 `POST /api/vision/run`(이전 요청이 끝난 뒤). `rerun()`, `event`, `busy`를 돌려준다
  - `<FrameView frameId width height>{svg children}</FrameView>` — `<img>` 위에 `viewBox="0 0 width height"` SVG를 겹친다

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("line delta over", () => expect(formatLineDelta(74, 123.33)).toBe("넘음 · +74 px (~123.3 mm)"));
test("line delta under", () => expect(formatLineDelta(-15, null)).toBe("선 아래 · -15 px"));
test("seat format", () => expect(formatSeat({ u: 8.7, v: 15.1 }, "off_seat")).toBe("OFF SEAT u +8.7 v +15.1"));
test("detection panel rows", () => { render(<DetectionPanel summary={{ status: "hand_alert", title: "경보 — 손 감지",
    message: "...", hand_alert: true, counts: { single_pre: 4, single_post: 0, bridge_pre: 3, bridge_post: 0, hand: 1 } }} model={...} ms={495} />);
  expect(within(row("브릿지 · 소성 전")).getByText("3")); expect(screen.getByText("mock-detector 0.1.0 · 495 ms")); });
test("stack panel too tall", () => { /* status too_tall → "경보 — TOO TALL", "ALARM · TOO TALL", "넘음 · +74 px" */ });
test("quality defect card", () => { /* verdict defect → "판정: 불량" 빨강 카드 + 사유 "· 균열" */ });
test("continuous runner waits for previous", () => { /* fake timers; 첫 요청 미완료 상태로 2초 → 호출 1회 */ });
test("error event shows 모델 응답 오류 card", ...);
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

상단은 스크린샷 014 구성을 따른다. 탭 줄 아래에 `ModeTabs`(객체 검출 / 양품·불량 / 적층 높이)를 둔다.

- **좌측 영상 영역:** ROI 전체 버튼, `AI 표시` 토글(끄면 오버레이 숨김), 십자선(AI 표시 OFF일 때), 오른쪽 세로 LiftControls, "CAM 01" 라벨.
- **우측 패널:** 모드별로 바뀐다. 아래쪽 `계속 재기(1초)` 토글은 적층 모드에서 기본 ON이다. `닫기` / `다시 재기` 버튼.
- **모드별 오버레이와 패널**
  - 객체 검출: 박스와 라벨 "단일 0.91"(브릿지는 "브릿지 0.87", 손은 "손 0.95")을 그리고, 패널은 DetectionPanel이다.
  - 양품·불량: 박스를 탭하면 대상이 선택되고 3단 구성을 보여 준다.
    1. ① 객체 검출 · ROI(작은 원본)
    2. ② ROI 크롭 확대: CSS `background-size`/`background-position`으로 확대하고, 결함 bbox가 있으면 표시한다.
    3. ③ 판정 카드: 양품 초록 / 불량 빨강 + 사유 목록
  - 적층 높이: 단별 반투명 폴리곤, 위험선(calib.danger_line) 보라색 폴리라인, 받침 중심 마커.
    - 패널 행: CRUCIBLE("POS OK · OK" / "ALARM · TOO TALL" / "ALARM · OFF SEAT"), 상태, 위치, 도가니 단 수, 위험선, 높이(참고 "~84.2 mm").
- **카메라 상태 카드:** 장치 CAM 01, 해상도(프레임 크기), 상태(대기 중 / 측정 중), 스크린샷(현재 프레임 jpg 다운로드), 녹화(토글 표시만), 카메라 다시 연결.
- **모델 표시:** 패널 하단에 "모델 {name} {version} · {ms} ms"를 작게 표시한다.

- [ ] **Step 4: 통과 확인** — `npx vitest run` PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: camera AI vision screen with detection, quality and stack modes"`

---

### Task 13: 스케줄 화면 + 수정·추가 + 콘텐츠허브 (017, 005, 006, 015)

**Files:**
- Create: `src/domain/stages.ts`, `src/pages/schedule/SchedulePage.tsx`, `ScheduleList.tsx`, `ScheduleGraphEditor.tsx`, `StageForm.tsx`, `ScheduleEditPage.tsx` (수정·추가 공용), `src/pages/settings/contenthub/ContentHubPage.tsx`, `PresetDetailModal.tsx`
- Test: `src/domain/stages.test.ts`, `src/pages/schedule/StageForm.test.tsx`, `src/pages/settings/contenthub/ContentHubPage.test.tsx`

**Interfaces:**
- Consumes: `/api/schedules*`, `/api/contenthub*`, Task 11 `profilePoints`, `formatHMS`, `StartConfirmModal`, `ProtocolModal`의 표 컴포넌트
- Produces:
  - `setHeatStageCount(stages: Stage[], n: 1|2|3|4) -> Stage[]`
    - 가열 단계를 n개로 맞춘다. 늘릴 때는 직전 가열 단계를 복제해 이름을 "가열 k"로 붙인다.
    - 건조, 냉각, 오픈 단계는 유지한다.
  - `STAGE_TABS = ["시작","가열 1","가열 2","가열 3","가열 4","냉각 1","냉각 2","오픈 온도"]` ("시작" = dry 단계). 존재하지 않는 단계 탭은 비활성이다.
  - `validateStage(s) -> string | null` — target>1560이면 "목표 온도는 최대 1,560°C입니다", 속도≤0이면 "속도는 0보다 커야 합니다"(heat/cool)

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("heat count 2→3 clones last heat", () => {
  const s = setHeatStageCount(ZIRCONIA_STAGES, 3);
  expect(s.map(x => x.name)).toEqual(["건조","가열 1","가열 2","가열 3","냉각 1","냉각 2","오픈 온도"]); });
test("heat count 2→1 drops 가열 2", ...);
test("validate max temp", () => expect(validateStage({ ...heat, target_c: 1561 })).toBe("목표 온도는 최대 1,560°C입니다"));
test("stage form disables save on error", ...);
test("content hub brand filter", async () => { /* "3M" 칩 클릭 → GET /api/contenthub?brand=3M 호출, 카드 1개 */ });
test("download shows toast", ...);   // "내 스케줄에 추가했습니다"
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

- **스케줄 화면(017)**
  - 좌측: "+ 추가", "삭제", ★ 즐겨찾기(개수), 전체 스케줄(개수), 폴더 트리, 별 토글
  - 우측 상단: 이름, 가열 단계 1단–4단, 최고 온도(주황), 총 시간
  - 그래프: Recharts LineChart에 단계 경계 점을 찍고, 각 점 옆에 값 칩(상승 속도 / 온도 / 유지 시간)을 붙인다. 칩을 탭하면 `StageForm` 팝오버가 열린다(드래그 편집은 하지 않음).
  - 하단: `저장`, `전체보기`(ProtocolModal), `▶ 시작하기`(시작 확인 → 시작 → 홈으로 이동)
- **수정·추가(005/006):** 상단 필드는 수정할 스케줄 / 스케줄 선택, 또는 저장 폴더 / 폴더 선택 / 스케줄 이름이다. 그 아래 단계 탭, 4칸 필드(선택 단계 · 목표 온도(≤1,560°C) · 상승·하강 속도(°C/분) · 유지 시간(분)), 버튼 `변경 취소|초기화` / `스케줄 저장`이 온다.
- **콘텐츠허브(015):** 검색창, 칩(전체 / 3M / Dentsply / Ivoclar / Kuraray), 카드(원형 로고 자리에 브랜드·제품명 텍스트 배지, 제품명, "표준 소성", 상세보기 / ↓ 다운로드).
- 409는 토스트로 보여 준다.

- [ ] **Step 4: 통과 확인** — `npx vitest run` PASS
- [ ] **Step 5: 커밋한다** — `git commit -m "feat: schedule list, graph editor, edit/add pages and content hub"`

---

### Task 14: 숫자 설정 화면 — 유휴온도, 나이트모드, 트레이, 온도보정, 세이프모드 (002, 004, 010, 012, 011)

**Files:**
- Create: `src/pages/settings/NumberSettingPage.tsx`, `src/pages/settings/simplePages.tsx` (설정값 정의 4개), `src/pages/settings/safemode/SafeModePage.tsx`, `src/api/useSettings.ts`
- Modify: `src/pages/settings/index.ts`
- Test: `NumberSettingPage.test.tsx`, `SafeModePage.test.tsx`

**Interfaces:**
- Consumes: `GET/PATCH /api/settings`, `/api/furnace/night/start`, Task 10 `NumberStepper`, `SettingsLayout`
- Produces:
  - `useSettings()`: `{ data, save(patch) }` (TanStack Query. 저장 성공 시 "저장했습니다" 토스트, 422면 서버 메시지)
  - `NumberSettingPage(props: { title, subtitle, icon, cardTitle, cardDesc, label, settingKey, min, max, step, unit, defaultValue?, applyLabel, extraAction?: {label, onClick} })`
  - 화면별 정의 (문구는 스크린샷 그대로)

    | 화면 | 제목 | 카드 제목 | 범위·기본값 | 버튼 |
    |---|---|---|---|---|
    | 유휴온도 | "유휴온도" | "대기 온도 유지" | 300–600, step 10, 기본 300 | `기본값` / `유휴온도 설정` |
    | 나이트모드 | "나이트모드" | "야간 온도 유지" | 100–300 | `설정값 적용` + `나이트모드 시작` |
    | 트레이 | "트레이" | "트레이 올림 제한 온도" | 250–500, 기본 400 | `기본값` / `제한 온도 설정` |
    | 온도보정 | "온도보정" | "온도 오프셋" | −100–100, step 1 | `보정값 초기화` / `온도보정 적용` |
  - `SafeModePage`: 사용 안 함/사용 토글, 대기 시간 칩(30분 / 60분 / 90분 / 120분 / 직접 입력). 직접 입력은 5–720 스테퍼, 버튼은 `저장`이다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("idle temp saves patch", async () => { /* + 클릭 → 310, "유휴온도 설정" → PATCH {idle_temp_c: 310} */ });
test("default button resets to 400 for tray", ...);
test("night start posts after apply", ...);       // PATCH {night_hold_c} 후 POST /api/furnace/night/start
test("safe mode custom bounds", ...);             // 직접 입력 800 → 720
test("server 422 shows message", ...);
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다** — 좌측 카드는 아이콘 원 + 카드 제목 + 설명, 우측 카드는 라벨 + 스테퍼 + "설정 범위 …" 보조문 + 버튼이다(스크린샷 002 배치).
- [ ] **Step 4: 통과 확인** → **Step 5: 커밋한다** — `git commit -m "feat: numeric settings pages and safe mode"`

---

### Task 15: 공정·시스템 화면 — 가마청소, 진공 테스트, 시스템 환경설정, 네트워크, 장치 정보, 제품 등록, 소프트웨어 업데이트 (001, 003, 016, 013, 007, 008, 009)

**Files:**
- Create: `src/pages/settings/cleaning/CleaningPage.tsx`, `vacuum/VacuumPage.tsx`, `system/SystemPage.tsx`, `network/NetworkPage.tsx`, `device/DevicePage.tsx`, `register/RegisterPage.tsx`, `update/UpdatePage.tsx`, `src/pages/settings/ProcessCard.tsx`
- Modify: `src/pages/settings/index.ts`
- Test: `CleaningPage.test.tsx`, `NetworkPage.test.tsx`, `DevicePage.test.tsx`, `UpdatePage.test.tsx`

**Interfaces:**
- Consumes: `/api/furnace/cleaning/start`, `/api/furnace/vacuum/start`, `/api/system/*`, `/api/settings`, `useLive().furnace`
- Produces: `ProcessCard({title, desc, badge, metrics: {label, value}[], actionLabel, onAction, disabled})` — 가마청소와 진공 테스트가 공유한다

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("cleaning start disabled while running", ...);   // furnace.status "running" → 버튼 비활성
test("cleaning shows elapsed from live state", ...);  // status "cleaning", elapsed_s 65 → "65SEC"
test("network lists and connects", ...);              // 목록 4개, 보안망 클릭 → 비밀번호 모달 → POST connect
test("device copy ip", ...);                          // navigator.clipboard.writeText("192.168.0.50"), 토스트 "IP 주소를 복사했습니다"
test("update check toast", ...);                      // "최신 상태입니다"
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현한다**

스크린샷 각 화면의 배치와 문구를 그대로 따른다.

- **가마청소:** 목표 온도 600°C, 경과 시간 "0SEC"(진행 중이면 증가), 배지 준비 / 진행 중.
- **진공 테스트:** 현재 진공도 %, 경과 시간, 배지 대기 / 측정 중.
- **시스템 환경설정**
  - 화면 언어: select. 한국어 · ENGLISH · 简体中文 · Tiếng Việt · Русский
  - 스피커 볼륨: 스테퍼와 슬라이더. 소리 테스트는 WebAudio 비프다.
  - 음성 안내 · 음성 명령 토글
  - USB 스케줄 가져오기: 버튼을 누르면 POST 후 "USB 스케줄을 가져왔습니다" 토스트
- **네트워크:** Wi-Fi 토글, 현재 연결 카드, 사용 가능한 네트워크 그리드(신호 %, 보안 여부), 네트워크 다시 검색, 연결 해제.
- **장치 정보:** 서버 값을 표로 보여 주고, IP 주소 복사와 상태 새로고침 버튼을 둔다.
- **제품 등록:** QR(`qrcode.react`, 값 `easydental://register?sn=AVX-2026-0001`), 이지덴틀 아이디 · 비밀번호 · 기기 별칭 · 설치 위치(선택), `제품 등록`.
- **소프트웨어 업데이트:** 현재 버전 표(제품 모델 AIVEX, 하드웨어 1.2, 통합 소프트웨어 2.2.0, 펌웨어 2.36, 운영체제 Raspberry Pi OS 12 (bookworm)), `온라인 업데이트 확인`, `소프트웨어 초기화`(확인 모달).

- [ ] **Step 4: 통과 확인** → **Step 5: 커밋한다** — `git commit -m "feat: process and system settings pages"`

---

### Task 16: 시연 패널 + Docker 배포 + README + E2E 스모크

**Files:**
- Create: `src/demo/DemoPanel.tsx`, `src/demo/useDemoHotkey.ts`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `README.md`, `frontend/playwright.config.ts`, `frontend/e2e/smoke.spec.ts`
- Modify: `src/app/App.tsx` (DemoPanel 장착)
- Test: `src/demo/DemoPanel.test.tsx`, `frontend/e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `/api/demo/*` (404면 패널 기능 전체 비활성), `useLive().speed`
- Produces: `Shift+D` 또는 `?demo=1`로 여닫는 패널.
  - 위치는 스테이지 **밖**(브라우저 우측 하단 고정)이라 스테이지만 녹화하면 보이지 않는다.
  - 기능: 시나리오 버튼 6개, 배속 ×1 / ×10 / ×60 / ×600, 다음 단계로 건너뛰기.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```ts
test("panel hidden when demo api 404", ...);
test("Shift+D toggles panel and scenario click posts", ...);   // POST /api/demo/scenario {name:"hand_in_chamber"}
```

```ts
// e2e/smoke.spec.ts (webServer: docker 없이 `uv run uvicorn app.main:app` + 빌드된 정적 파일, DEMO_PANEL=1)
test("hand alarm reaches home within 3s", async ({ page, request }) => {
  await page.goto("/"); await expect(page.getByText("시작 대기")).toBeVisible();
  await request.post("/api/demo/scenario", { data: { name: "hand_in_chamber" } });
  await expect(page.getByText("경보 — 손 감지")).toBeVisible({ timeout: 3000 });
});
test("camera stack mode shows TOO TALL", async ({ page, request }) => {
  await request.post("/api/demo/scenario", { data: { name: "stack_too_tall" } });
  await page.goto("/settings/camera"); await page.getByRole("button", { name: "적층 높이" }).click();
  await expect(page.getByText("경보 — TOO TALL")).toBeVisible();
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run`, `npx playwright test` FAIL
- [ ] **Step 3: 구현한다**

- **Dockerfile:** 멀티스테이지로 만든다.
  1. node:20으로 `npm ci && npm run build`
  2. python:3.12-slim + uv로 `uv sync --frozen --no-dev`. `frontend/dist`를 `/app/static`으로, `samples/`를 `/app/samples`로 복사한다.
  - 실행: `uvicorn app.main:app --host 0.0.0.0 --port 8000`
  - 환경변수: `STATIC_DIR=/app/static`, `SAMPLES_DIR=/app/samples`
- **compose.yaml:** 포트 8000, 볼륨 `./data:/app/data`(SQLite), env `DEMO_PANEL`, `BASIC_AUTH_USER`, `BASIC_AUTH_PASS`.
- **README.md (한국어):**
  1. 개요와 스크린샷 1장
  2. 실행: 로컬 개발과 `docker compose up`
  3. 시연 방법: 패널 단축키, 추천 녹화 순서(정상 트레이 → 손 → 양품/불량 → 적층 3종 → 홈 ×600 진행)
  4. **실제 AI 모델 교체 가이드**
     - Protocol 구현 → `config.yaml`의 `vision.detector: "python:mypkg.yolo:YoloDetector"` + options
     - 또는 `http:<url>` 모델 서버 계약(`/detect`, `/classify`, `/estimate`, `docs/contracts/*.schema.json`)
     - YOLO 5클래스는 `detections_from_yolo`를 쓰면 된다는 점
     - 계약 스위트(`tests/vision/contract_suite.py`)로 검증하는 법
  5. 샘플·캘리브레이션 교체(`samples/README.md` 링크)
  6. 화면 목록과 스크린샷 번호 대응표

- [ ] **Step 4: 통과 확인**

Run: `cd backend && uv run pytest -q && cd ../frontend && npx vitest run && npx playwright test && cd .. && docker compose build`
Expected: 모두 PASS, 이미지 빌드 성공. `docker compose up` 후 `http://localhost:8000` 접속 시 홈 화면이 떠야 한다.

- [ ] **Step 5: 커밋한다** — `git commit -m "feat: demo panel, docker deployment, README and e2e smoke tests"`
