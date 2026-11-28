import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, ApiError } from '../../api/client'
import type { Schedule } from '../../api/types'
import { Toaster } from '../../components/Toast'
import { ZIRCONIA_STAGES } from '../../domain/testData'
import { useLive } from '../../store/live'
import { useSelection } from '../../store/selection'
import { SchedulePage } from './SchedulePage'

const SCHEDULES: Schedule[] = [
  { id: 1, name: '지르코니아 표준 1530', folder: '', favorite: true, stages: ZIRCONIA_STAGES },
  { id: 2, name: '고투명 1500', folder: '', favorite: false, stages: ZIRCONIA_STAGES },
]
const RUNNING_MSG = '실행 중인 스케줄은 수정하거나 삭제할 수 없습니다'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/schedule']}>
        <Routes>
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/schedule/:id/edit" element={<p>수정 화면</p>} />
        </Routes>
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useLive.setState(useLive.getInitialState())
  useSelection.setState(useSelection.getInitialState())
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SCHEDULES), { status: 200 })))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('shows the favorite schedule with its summary and chips', async () => {
  renderPage()
  expect(await screen.findByDisplayValue('지르코니아 표준 1530')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '2단' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('1,530°C')).toBeInTheDocument()
  expect(screen.getByText('6:02')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'T2 온도 1530°C' })).toBeInTheDocument()
})

test('picking a schedule sets the shared selection', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getAllByRole('button', { name: '고투명 1500' })[0])
  expect(useSelection.getState().selectedScheduleId).toBe(2)
  expect(await screen.findByDisplayValue('고투명 1500')).toBeInTheDocument()
})

test('heat count 3단 adds a T3 stage', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '3단' }))
  expect(screen.getByRole('button', { name: '3단' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'T3 온도 1530°C' })).toBeInTheDocument()
})

test('saving a running schedule shows the 409 reason as a toast', async () => {
  const put = vi.spyOn(api, 'put').mockRejectedValue(new ApiError(409, RUNNING_MSG))
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  expect(await screen.findByText(RUNNING_MSG)).toBeInTheDocument()
  expect(put).toHaveBeenCalledWith('/schedules/1', expect.objectContaining({ id: 1 }))
})

test('deleting a running schedule shows the 409 reason as a toast', async () => {
  vi.spyOn(api, 'del').mockRejectedValue(new ApiError(409, RUNNING_MSG))
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: /삭제/ }))
  const dialog = screen.getByRole('dialog', { name: '스케줄 삭제' })
  fireEvent.click(dialog.querySelector('.btn--danger')!)
  expect(await screen.findByText(RUNNING_MSG)).toBeInTheDocument()
})

test('a chip opens the stage form and 적용 updates the graph', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: 'T2 온도 1530°C' }))
  fireEvent.change(screen.getByLabelText('목표 온도'), { target: { value: '1500' } })
  fireEvent.click(screen.getByRole('button', { name: '적용' }))
  expect(screen.getByRole('button', { name: 'T2 온도 1500°C' })).toBeInTheDocument()
  expect(screen.getByText('1,500°C')).toBeInTheDocument()
})

// ── review fix round 1 ───────────────────────────────────────────────────

test('popover closes when the heat count changes (오픈 온도 open, then 1단)', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '오픈 온도 300°C' }))
  expect(screen.getByRole('form')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '1단' }))
  expect(screen.queryByRole('form')).toBeNull()
  expect(screen.getByRole('button', { name: '1단' })).toHaveAttribute('aria-pressed', 'true')
})

test('popover never writes into another stage after the stage list changes', async () => {
  const put = vi.spyOn(api, 'put').mockResolvedValue(SCHEDULES[0])
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: 'T2 온도 1530°C' }))
  fireEvent.click(screen.getByRole('button', { name: '1단' }))
  expect(screen.queryByRole('form')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  await vi.waitFor(() => expect(put).toHaveBeenCalled())
  const stages = (put.mock.calls[0][1] as Schedule).stages
  expect(stages.find((s) => s.name === '냉각 1')).toEqual(ZIRCONIA_STAGES[3])
})

test('switching schedules closes the popover', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: 'T2 온도 1530°C' }))
  fireEvent.click(screen.getAllByRole('button', { name: '고투명 1500' })[0])
  await screen.findByDisplayValue('고투명 1500')
  expect(screen.queryByRole('form')).toBeNull()
})

test('saving a renamed draft keeps a star toggled meanwhile', async () => {
  let server = SCHEDULES.map((s) => ({ ...s }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.endsWith('/favorite')) {
        const id = Number(url.split('/')[3])
        const { favorite } = JSON.parse(String(init.body)) as { favorite: boolean }
        server = server.map((s) => (s.id === id ? { ...s, favorite } : s))
        return new Response(JSON.stringify(server.find((s) => s.id === id)), { status: 200 })
      }
      if (init?.method === 'PUT') return new Response(String(init.body), { status: 200 })
      return new Response(JSON.stringify(server), { status: 200 })
    }),
  )
  renderPage()
  const name = await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.change(name, { target: { value: '표준 (수정)' } })
  fireEvent.click(screen.getAllByRole('button', { name: '지르코니아 표준 1530 즐겨찾기 해제' })[0])
  await vi.waitFor(() => expect(server[0].favorite).toBe(false))
  await screen.findByRole('button', { name: '지르코니아 표준 1530 즐겨찾기' })
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  const fetchMock = vi.mocked(fetch)
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PUT')).toBe(true))
  const [, putInit] = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!
  expect(JSON.parse(String(putInit!.body))).toMatchObject({ id: 1, name: '표준 (수정)', favorite: false })
})

test('수정 opens the edit page of the selected schedule', async () => {
  renderPage()
  await screen.findByDisplayValue('지르코니아 표준 1530')
  fireEvent.click(screen.getByRole('button', { name: '수정' }))
  expect(await screen.findByText('수정 화면')).toBeInTheDocument()
})

test('the folder holding the selected schedule is expanded', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(
        JSON.stringify([...SCHEDULES, { id: 4, name: '제조사 예시 1450', folder: '제조사 예시', favorite: false, stages: ZIRCONIA_STAGES }]),
        { status: 200 },
      ),
    ),
  )
  useSelection.setState({ selectedScheduleId: 4 })
  renderPage()
  expect(await screen.findByDisplayValue('제조사 예시 1450')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '제조사 예시 1450' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: /제조사 예시\s*1$/ })).toHaveAttribute('aria-expanded', 'true')
})
