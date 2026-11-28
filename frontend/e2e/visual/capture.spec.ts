import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

/**
 * One test per reference screen/state. Saves the 1280×800 stage to e2e/visual/out/<NNN>.png
 * for side-by-side comparison with docs/reference/screens/<NNN>.png.
 *
 * Tests share one fresh backend and run in file order: idle screens first, then the states that
 * start a schedule (020) or raise the hand alarm.
 */
const OUT = fileURLToPath(new URL('./out/', import.meta.url))

// Reference screenshots show 오후 4:41.
const REF_TIME = new Date('2026-11-27T16:41:00+09:00')

type Furnace = { status: string; stage_index: number; temp_c: number }

async function open(page: Page, path: string) {
  await page.clock.setFixedTime(REF_TIME)
  await page.goto(path)
  await expect(page.getByText('연결됨', { exact: true }).first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Like open(), for screens whose top bar shows the furnace temperature (wait for the first WS tick). */
async function openWithTemp(page: Page, path: string) {
  await open(page, path)
  await expect(page.locator('.topbar__temp')).toHaveText(/^\d+°C$/)
}

async function capture(page: Page, name: string) {
  await page.getByTestId('stage').screenshot({ path: `${OUT}${name}.png`, animations: 'disabled' })
}

async function openIdleHome(page: Page) {
  await open(page, '/')
  await expect(page.getByText('지르코니아 표준 1530')).toBeVisible()
  await expect(page.getByText('시작 대기')).toBeVisible()
}

const speed = (req: APIRequestContext, factor: number) => req.post('/api/demo/speed', { data: { factor } })

/** Run the furnace forward at demo speed until `cond` holds for the live state. */
async function runUntil(req: APIRequestContext, factor: number, cond: (f: Furnace) => boolean) {
  await speed(req, factor)
  await expect
    .poll(async () => cond((await (await req.get('/api/furnace/state')).json()) as Furnace), {
      timeout: 40_000,
      intervals: [200],
    })
    .toBe(true)
}

test('021 home (idle)', async ({ page }) => {
  await openIdleHome(page)
  await capture(page, '021')
})

test('019 protocol modal over home', async ({ page }) => {
  await openIdleHome(page)
  await page.getByRole('button', { name: '전체 단계' }).click()
  await expect(page.getByRole('dialog', { name: '프로토콜 전체 단계' })).toBeVisible()
  await capture(page, '019')
})

test('018 start-confirm modal over home', async ({ page }) => {
  await openIdleHome(page)
  // Freeze timers so the 5-second countdown stays at "확인 (5)" and never auto-starts.
  await page.clock.install({ time: REF_TIME })
  await page.clock.pauseAt(REF_TIME)
  await page.getByRole('button', { name: '스케줄 시작' }).click()
  await expect(page.getByRole('button', { name: '확인 (5)' })).toBeVisible()
  await capture(page, '018')
  await page.getByRole('button', { name: '취소' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

// ── 스케줄 (017) · 수정/추가 (005/006) · 콘텐츠허브 (015) ──────────────────
test('017 schedule (지르코니아 표준 1530, 2단)', async ({ page }) => {
  await openWithTemp(page, '/schedule')
  await expect(page.getByLabel('스케줄 이름')).toHaveValue('지르코니아 표준 1530')
  await expect(page.getByRole('button', { name: '2단' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'T2 온도 1530°C' })).toBeVisible()
  await capture(page, '017')
})

test('017 chip opens the stage form popover', async ({ page }) => {
  await openWithTemp(page, '/schedule')
  await page.getByRole('button', { name: 'T2 온도 1530°C' }).click()
  await expect(page.getByRole('form')).toBeVisible()
  // The scrim covers the whole stage: the heat-count buttons and the list cannot be tapped.
  for (const name of ['1단', '고투명 1500']) {
    const box = (await page.getByRole('button', { name, exact: true }).first().boundingBox())!
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [box.x + box.width / 2, box.y + box.height / 2])
    expect(hit).toBe('graph__scrim')
  }
  await capture(page, '017-popover')
  await page.getByRole('button', { name: '취소' }).click()
  await expect(page.getByRole('form')).toHaveCount(0)
})

test('005 schedule edit', async ({ page }) => {
  await openWithTemp(page, '/schedule/1/edit')
  await expect(page.getByRole('heading', { name: '스케줄 수정' })).toBeVisible()
  await expect(page.getByLabel('목표 온도')).toHaveValue('10')
  await capture(page, '005')
})

test('006 schedule add', async ({ page }) => {
  await openWithTemp(page, '/schedule/new')
  await expect(page.getByRole('heading', { name: '스케줄 추가' })).toBeVisible()
  await expect(page.getByLabel('스케줄 이름')).toHaveValue('새 스케줄')
  await capture(page, '006')
})

test('015 content hub', async ({ page }) => {
  await openWithTemp(page, '/settings/contenthub')
  await expect(page.getByRole('article')).toHaveCount(3)
  await capture(page, '015')
})

// ── 카메라 / AI 비전 (014 + demo video modes) ─────────────────────────────
const scenario = (req: APIRequestContext, name: string) => req.post('/api/demo/scenario', { data: { name } })

async function openCamera(page: Page, name: string) {
  await scenario(page.request, name)
  await open(page, '/settings/camera')
  await expect(page.getByRole('heading', { name: '카메라', exact: true })).toBeVisible()
  await expect(page.getByText(/^\d+°C$/)).toBeVisible()
}

async function frameLoaded(page: Page) {
  await expect
    .poll(() => page.locator('.frame-view__img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), {
      timeout: 10_000,
    })
    .toBe(true)
}

async function aiOn(page: Page, mode: '객체 검출' | '양품·불량' | '적층 높이') {
  // Tapping a mode button turns AI 표시 on.
  await page.getByRole('button', { name: mode, exact: true }).click()
}

const card = (page: Page) => page.locator('.cam__side').getByRole('status')

test('014 camera shell (AI 표시 off)', async ({ page }) => {
  await openCamera(page, 'tray_pre_sinter')
  await expect(page.getByText('카메라 상태')).toBeVisible()
  await expect(page.getByText('연결 대기')).toBeVisible()
  await capture(page, '014')
})

test('camera detection: tray_pre_sinter (vs video 0:10)', async ({ page }) => {
  await openCamera(page, 'tray_pre_sinter')
  await aiOn(page, '객체 검출')
  await expect(card(page)).toContainText('검출 완료', { timeout: 10_000 })
  await frameLoaded(page)
  await capture(page, 'camera-detection')
})

test('camera detection: hand_in_chamber (vs video 0:13–0:25)', async ({ page }) => {
  await openCamera(page, 'hand_in_chamber')
  await aiOn(page, '객체 검출')
  await expect(card(page)).toContainText('경보 — 손 감지', { timeout: 10_000 })
  // The alarm flip triggers one more detection run; capture once it has settled.
  await expect(page.getByRole('button', { name: '다시 재기' })).toBeEnabled({ timeout: 10_000 })
  await frameLoaded(page)
  await capture(page, 'camera-hand')
  await scenario(page.request, 'tray_pre_sinter')
  await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 5000 })
})

test('camera quality: tray_post_sinter defect (#3) and good (#6) (vs video 0:35–0:40)', async ({ page }) => {
  await openCamera(page, 'tray_post_sinter')
  await aiOn(page, '양품·불량')
  await page.getByRole('button', { name: /^#3 / }).click({ timeout: 10_000 })
  await expect(card(page)).toContainText('판정: 불량', { timeout: 10_000 })
  await frameLoaded(page)
  await capture(page, 'camera-quality-defect')
  await page.getByRole('button', { name: /^#6 / }).click()
  await expect(card(page)).toContainText('판정: 양품', { timeout: 10_000 })
  await capture(page, 'camera-quality-good')
})

for (const [name, title] of [
  ['stack_ok', '정상'],
  ['stack_too_tall', '경보 — TOO TALL'],
  ['stack_off_seat', '경보 — 위치 이탈'],
] as const) {
  test(`camera stack height: ${name} (vs video)`, async ({ page }) => {
    await openCamera(page, name)
    await aiOn(page, '적층 높이')
    await expect(card(page)).toContainText(title, { timeout: 10_000 })
    await frameLoaded(page)
    await capture(page, `camera-${name.replace('_', '-')}`)
  })
}

test('camera: back to the default scenario', async ({ page }) => {
  await scenario(page.request, 'tray_pre_sinter')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('020 home (running, 가열 (2) ~1277°C)', async ({ page }) => {
  const req = page.request
  expect((await req.post('/api/furnace/start', { data: { schedule_id: 1 } })).ok()).toBe(true)
  await runUntil(req, 600, (f) => f.stage_index === 2 && f.temp_c >= 1150)
  await runUntil(req, 60, (f) => f.temp_c >= 1272)
  await speed(req, 1)
  await open(page, '/')
  await expect(page.getByText('가열 중')).toBeVisible()
  await expect(page.getByText('가열 (2)')).toBeVisible()
  await capture(page, '020')
})

test('hand alarm banner appears within 1 s of the hand and clears when it leaves', async ({ page }) => {
  await open(page, '/settings/idletemp')
  await page.request.post('/api/demo/scenario', { data: { name: 'hand_in_chamber' } })
  await expect(page.getByRole('alert')).toContainText('경보 — 손 감지', { timeout: 3000 })
  await capture(page, 'hand-alarm-settings')
  await page.getByRole('link', { name: /홈/ }).click()
  await expect(page.getByText('가열 중')).toBeVisible()
  await expect(page.getByRole('alert')).toBeVisible()
  await capture(page, 'hand-alarm-home')
  await page.request.post('/api/demo/scenario', { data: { name: 'tray_pre_sinter' } })
  await expect(page.getByRole('alert')).toHaveCount(0, { timeout: 3000 })
})

test('002 settings layout (idletemp)', async ({ page }) => {
  await open(page, '/settings/idletemp')
  await expect(page.getByRole('heading', { name: '유휴온도' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue('300')
  await capture(page, '002')
})

for (const [num, path, heading, value] of [
  ['004', 'night', '나이트모드', '100'],
  ['010', 'tray', '트레이', '400'],
  ['012', 'tempcal', '온도보정', '0'],
] as const) {
  test(`${num} numeric setting (${path})`, async ({ page }) => {
    await open(page, `/settings/${path}`)
    await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveValue(value)
    await capture(page, num)
  })
}

test('011 safe mode', async ({ page }) => {
  await open(page, '/settings/safemode')
  await expect(page.getByRole('heading', { name: '세이프모드', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '30분' })).toHaveAttribute('aria-pressed', 'true')
  await capture(page, '011')
})

// ── 공정·시스템 (001, 003, 016, 013, 007, 008, 009) ───────────────────────
for (const [num, path, heading, ready] of [
  ['001', 'cleaning', '가마청소', '가마청소 시작'],
  ['003', 'vacuum', '진공 테스트', '진공 테스트 시작'],
  ['016', 'system', '시스템 환경설정', 'USB 스케줄 가져오기'],
  ['013', 'network', '네트워크 설정', '네트워크 다시 검색'],
  ['007', 'device', '장치 정보', 'IP 주소 복사'],
  ['008', 'register', '제품 등록', '제품 등록'],
  ['009', 'update', '소프트웨어 업데이트', '온라인 업데이트 확인'],
] as const) {
  test(`${num} ${path}`, async ({ page }) => {
    await openWithTemp(page, `/settings/${path}`)
    await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: ready, exact: true }).first()).toBeVisible()
    if (path === 'device') await expect(page.getByText('AVX-2026-0001').first()).toBeVisible()
    if (path === 'network') await expect(page.getByText('Free_WiFi')).toBeVisible()
    if (path === 'update') await expect(page.getByText('2.2.0')).toBeVisible()
    await capture(page, num)
  })
}

// Shared components placed at reference coordinates (dev-only /__gallery fixture).
test('gallery: stepper, buttons, toggles (vs 002 / 013 / 016)', async ({ page }) => {
  await open(page, '/__gallery/controls')
  await expect(page.getByRole('textbox')).toBeVisible()
  await capture(page, 'gallery-controls')
})

test('gallery: modal (vs 018)', async ({ page }) => {
  await open(page, '/__gallery/modal')
  await expect(page.getByRole('dialog')).toBeVisible()
  await capture(page, 'gallery-modal')
})
