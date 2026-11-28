import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, ApiError } from '../../api/client'
import type { FurnaceState, Schedule } from '../../api/types'
import { Toaster } from '../../components/Toast'
import { ZIRCONIA_STAGES } from '../../domain/testData'
import { useLive } from '../../store/live'
import { useSelection } from '../../store/selection'
import { HomePage } from './HomePage'

const SCHEDULES: Schedule[] = [
  { id: 1, name: '지르코니아 표준 1530', folder: '', favorite: true, stages: ZIRCONIA_STAGES },
  { id: 2, name: '고투명 1500', folder: '', favorite: false, stages: ZIRCONIA_STAGES },
]

const IDLE: FurnaceState = {
  status: 'idle', schedule_id: null, schedule_name: '', stage_index: -1, stage_name: '', next_stage_name: null,
  stage_target_c: null, stage_rate: null, stage_hold_s: 0, temp_c: 25.2, setpoint_c: 25, elapsed_s: 0,
  total_s: 0, remaining_s: 0, progress: 0, lift: 'up', vacuum_pct: 0, history: [],
}

const RUNNING: FurnaceState = {
  ...IDLE, status: 'running', schedule_id: 1, schedule_name: '지르코니아 표준 1530', stage_index: 2,
  stage_name: '가열 2', next_stage_name: '냉각 1', stage_target_c: 1530, stage_rate: 5, stage_hold_s: 7200,
  temp_c: 1277.4, setpoint_c: 1277, elapsed_s: 7158, total_s: 21705, remaining_s: 14547, progress: 0.33,
  history: [[0, 25], [2625, 900], [7158, 1277]],
}

function renderHome() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <HomePage />
      <Toaster />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useLive.setState(useLive.getInitialState())
  useSelection.setState(useSelection.getInitialState())
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SCHEDULES), { status: 200 })))
})
afterEach(() => vi.restoreAllMocks())

test('home idle shows 시작 대기 and 스케줄 시작', async () => {
  useLive.setState({ furnace: IDLE })
  renderHome()
  expect(await screen.findByText('지르코니아 표준 1530')).toBeInTheDocument()
  expect(screen.getByText('시작 대기')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '스케줄 시작' })).toBeEnabled()
  expect(screen.getByRole('button', { name: '정지' })).toBeDisabled()
  expect(screen.getByText('06:01:45')).toBeInTheDocument() // profile total for an idle furnace
  expect(screen.getByText('건조')).toBeInTheDocument()
  expect(screen.getByText('가열 (1)')).toBeInTheDocument() // next stage
})

test('home shows the selected schedule when idle', async () => {
  useLive.setState({ furnace: IDLE })
  useSelection.setState({ selectedScheduleId: 2 })
  renderHome()
  expect(await screen.findByText('고투명 1500')).toBeInTheDocument()
})

test('home running shows 가열 중 and remaining time', async () => {
  useLive.setState({ furnace: RUNNING })
  useSelection.setState({ selectedScheduleId: 2 }) // running schedule wins over the selection
  renderHome()
  expect(await screen.findByText('가열 중')).toBeInTheDocument()
  expect(screen.getByText('04:02:27')).toBeInTheDocument()
  expect(screen.getByText('지르코니아 표준 1530')).toBeInTheDocument()
  expect(await screen.findByText('가열 (2)')).toBeInTheDocument()
  expect(screen.getByText('냉각 (1)')).toBeInTheDocument()
  expect(screen.getByText('33%')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '스케줄 시작' })).toBeDisabled()
  expect(screen.getByRole('button', { name: '정지' })).toBeEnabled()
})

test('home shows server refusal', async () => {
  useLive.setState({ furnace: IDLE })
  const post = vi.spyOn(api, 'post').mockRejectedValue(new ApiError(409, '위험선을 넘었습니다 — 적층을 낮추세요'))
  renderHome()
  await screen.findByText('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '스케줄 시작' }))
  fireEvent.click(screen.getByRole('button', { name: '확인 (5)' }))
  expect(await screen.findByText('위험선을 넘었습니다 — 적층을 낮추세요')).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith('/furnace/start', { schedule_id: 1 })
})

test('home start shows the server notice as info toast', async () => {
  useLive.setState({ furnace: IDLE })
  vi.spyOn(api, 'post').mockResolvedValue({ state: RUNNING, notice: '적층 높이를 아직 확인하지 않았습니다' })
  renderHome()
  await screen.findByText('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '스케줄 시작' }))
  fireEvent.click(screen.getByRole('button', { name: '확인 (5)' }))
  expect(await screen.findByText('적층 높이를 아직 확인하지 않았습니다')).toBeInTheDocument()
  expect(useLive.getState().furnace?.status).toBe('running')
})

test('lift refusal shows the server reason', async () => {
  useLive.setState({ furnace: IDLE })
  vi.spyOn(api, 'post').mockRejectedValue(new ApiError(409, '손이 감지되어 리프트를 움직일 수 없습니다'))
  renderHome()
  fireEvent.click(screen.getByRole('button', { name: '내리기' }))
  expect(await screen.findByText('손이 감지되어 리프트를 움직일 수 없습니다')).toBeInTheDocument()
})

test('전체 단계 opens the protocol table', async () => {
  useLive.setState({ furnace: IDLE })
  renderHome()
  await screen.findByText('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '전체 단계' }))
  const dialog = screen.getByRole('dialog', { name: '프로토콜 전체 단계' })
  for (const h of ['항목명', '온도', '속도', '유지시간']) expect(dialog).toHaveTextContent(h)
  expect(dialog).toHaveTextContent('1,530°C')
  expect(dialog).toHaveTextContent('02:00:00')
  fireEvent.click(screen.getByRole('button', { name: '확인' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test.each(['night', 'cleaning', 'vacuum_test'] as const)('정지 is enabled during %s and stops it', async (status) => {
  useLive.setState({ furnace: { ...IDLE, status } })
  const post = vi.spyOn(api, 'post').mockResolvedValue(IDLE)
  renderHome()
  await screen.findByText('지르코니아 표준 1530')
  const stop = screen.getByRole('button', { name: '정지' })
  expect(stop).toBeEnabled()
  fireEvent.click(stop)
  await vi.waitFor(() => expect(useLive.getState().furnace?.status).toBe('idle'))
  expect(post).toHaveBeenCalledWith('/furnace/stop')
})

test('스케줄 시작 during night mode shows the Korean refusal', async () => {
  useLive.setState({ furnace: { ...IDLE, status: 'night' } })
  vi.spyOn(api, 'post').mockRejectedValue(new ApiError(409, '나이트모드 실행 중입니다 — 정지 후 시작하세요'))
  renderHome()
  await screen.findByText('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '스케줄 시작' }))
  fireEvent.click(screen.getByRole('button', { name: '확인 (5)' }))
  expect(await screen.findByText('나이트모드 실행 중입니다 — 정지 후 시작하세요')).toBeInTheDocument()
})
