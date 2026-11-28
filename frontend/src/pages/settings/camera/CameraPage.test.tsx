import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { VisionEvent } from '../../../api/types'
import { useLive } from '../../../store/live'
import { CameraPage } from './CameraPage'

const FRAME = { id: 'tray_post_sinter-0', width: 633, height: 607, captured_at: '2026-11-28T00:00:00Z' }
const MODEL = { name: 'mock-detector', version: '1' }
const DETECTION: VisionEvent = {
  mode: 'detection',
  frame_id: FRAME.id,
  error: null,
  result: {
    task: 'detection',
    model: MODEL,
    frame: FRAME,
    inference_ms: 480,
    output: {
      objects: [
        { id: 3, kind: 'single', sinter: 'post', bbox: [250, 194, 331, 319], score: 0.93 },
        { id: 6, kind: 'bridge', sinter: 'post', bbox: [488, 279, 633, 534], score: 0.86 },
      ],
    },
  },
  judgement: { status: 'ok', counts: { single_post: 1, bridge_post: 1 }, hand_alert: false, title: '검출 완료', message: '…' },
}
const QUALITY: VisionEvent = {
  mode: 'quality',
  frame_id: FRAME.id,
  error: null,
  result: {
    task: 'quality',
    model: { name: 'mock-quality', version: '1' },
    frame: { ...FRAME, id: `${FRAME.id}:roi3`, width: 81, height: 125 },
    inference_ms: 500,
    output: { target_object_id: 3, defect_score: 0.91, defects: [{ type: 'crack', score: 0.88, bbox: [10, 18, 54, 100] }] },
  },
  judgement: { verdict: 'defect', defect_score: 0.91, reasons: ['균열'], title: '판정: 불량' },
}

let runs: unknown[] = []
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 })

beforeEach(() => {
  runs = []
  useLive.setState(useLive.getInitialState())
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/vision/run') {
        const body = JSON.parse(String(init?.body)) as { mode: string }
        runs.push(body)
        return json(body.mode === 'quality' ? QUALITY : body.mode === 'detection' ? DETECTION : { ...DETECTION, mode: body.mode, result: null, judgement: null })
      }
      if (url === '/api/vision/latest') return json({ detection: DETECTION })
      if (url === '/api/vision/models') return json({ detector: MODEL, quality: MODEL, stack_height: MODEL })
      if (url === '/api/vision/calib') return json({ calib_version: 'x', danger_line: [[0, 0], [1, 1]], px_per_mm: 4.6, seat_center: [1, 1], seat_tolerance_px: 6, seat_baseline_y: 548 })
      return json({})
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CameraPage />
    </QueryClientProvider>,
  )
}

test('re-entering 양품·불량 never reuses the previous target', async () => {
  renderPage()
  fireEvent.click(screen.getByRole('button', { name: '양품·불량' }))
  fireEvent.click(await screen.findByRole('button', { name: /^#3 / }))
  expect(await screen.findByText('판정: 불량')).toBeInTheDocument()
  expect(runs).toContainEqual({ mode: 'quality', target_object_id: 3 })

  fireEvent.click(screen.getByRole('button', { name: '적층 높이' }))
  fireEvent.click(screen.getByRole('button', { name: '양품·불량' }))
  await act(async () => {})
  expect(screen.getByText('판정할 보철물을 누르세요')).toBeInTheDocument()
  expect(screen.queryByText('판정: 불량')).toBeNull()
  expect(runs.filter((r) => (r as { mode: string }).mode === 'quality')).toHaveLength(1)
})

test('tapping a mode button turns AI 표시 on; the user can switch it off again', async () => {
  renderPage()
  const ai = screen.getByRole('switch', { name: 'AI 표시' })
  expect(ai).toHaveAttribute('aria-checked', 'false')
  fireEvent.click(screen.getByRole('button', { name: '객체 검출' }))
  expect(ai).toHaveAttribute('aria-checked', 'true')
  await act(async () => {})
  fireEvent.click(ai)
  expect(ai).toHaveAttribute('aria-checked', 'false')
})
