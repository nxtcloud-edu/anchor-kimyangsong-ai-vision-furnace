# 시연 서버 배포 안내 (x86 / linux-amd64)

## 전달 파일
- `anchor-ai-vision_0.1.0_amd64.tar.gz` — Docker 이미지 (`anchor-ai-vision:0.1.0`, linux/amd64)
- `compose.yaml` — 서버용 실행 설정 (빌드 없이 이미지로 실행)

## 서버 요구 사항
- x86_64 리눅스 + Docker Engine 24 이상, Docker Compose v2

## 실행
```bash
# 1) 이미지 불러오기
gunzip -c anchor-ai-vision_0.1.0_amd64.tar.gz | docker load

# 2) compose.yaml이 있는 폴더에서 실행 (시연 패널 켜짐, 포트 8000)
docker compose up -d

# 3) 확인
curl http://localhost:8000/api/health    # {"status":"ok"}
```
브라우저에서 `http://<서버주소>:8000` 접속.

## 옵션 (환경변수, 실행 전에 지정)
| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` | 8000 | 호스트 포트 |
| `DEMO_PANEL` | 1 | 1이면 시연 패널(Shift+D)·시연 API 활성. 시연이 아니면 0 |
| `BASIC_AUTH_USER` / `BASIC_AUTH_PASS` | (빈 값) | 둘 다 지정하면 전체 경로에 기본 인증 |

예: `PORT=9000 BASIC_AUTH_USER=demo BASIC_AUTH_PASS='비밀번호' docker compose up -d`

공개 인터넷에 올릴 때는 기본 인증을 켜는 것을 권장합니다(시연 패널로 누구나 시나리오를 바꿀 수 있음).

## 시연 진행
1. 브라우저에서 화면을 한 번 클릭(경고음 재생 허용)한 뒤 `Shift+D`로 시연 패널을 엽니다. 패널은 1280×800 화면 바깥에 있어 화면만 녹화하면 보이지 않습니다.
2. 시나리오 버튼으로 장면 전환: 소성 전/후 트레이, 손 감지, 적층 정상/TOO TALL/위치 이탈.
3. 설정 → 카메라에서 `객체 검출 / 양품·불량 / 적층 높이` 버튼을 누르면 AI 표시가 켜지고 판정이 나옵니다.
4. 홈에서 스케줄 시작 후 패널의 배속(×10/×60/×600)으로 소성 진행을 빠르게 보여줄 수 있습니다.

## 관리
- 중지: `docker compose down` (데이터 유지) / 초기화: `docker compose down -v`
- 로그: `docker compose logs -f`

---

## Amplify 구성 (화면은 Amplify, 서버는 EC2 + HTTPS)

Amplify Hosting은 정적 화면만 호스팅하므로 Python 서버는 EC2에 두고 HTTPS(Caddy + Let's Encrypt)로 노출한다. 인증서용 호스트명은 도메인 등록 없이 `<IP를 -로 이은 값>.sslip.io`를 쓴다(고정 IP 필요: Elastic IP).

### 서버 (EC2)
`deploy/https/compose.yaml` + `deploy/https/Caddyfile`을 서버에 두고 `.env` 작성 후 실행:
```bash
API_HOST=18-207-22-52.sslip.io
CORS_ORIGINS=https://main.<appId>.amplifyapp.com   # 화면 주소만 API 호출 허용
DEMO_PANEL=1
IMAGE_TAG=0.1.1
```
`docker compose up -d` → 보안 그룹 80(인증서 발급·리다이렉트)과 443 개방 필요.

### 화면 (Amplify, Git 연결 없이 수동 배포)
```bash
cd frontend && VITE_API_BASE=https://18-207-22-52.sslip.io npm run build
(cd dist && zip -qr ../ui.zip .)
aws amplify create-deployment --app-id <appId> --branch-name main   # jobId, zipUploadUrl
curl -H "Content-Type: application/zip" --upload-file ui.zip "<zipUploadUrl>"
aws amplify start-deployment --app-id <appId> --branch-name main --job-id <jobId>
```
SPA 새로고침용 rewrite(확장자 없는 경로 → /index.html, 200)는 앱 생성 시 custom rule로 설정되어 있다.
