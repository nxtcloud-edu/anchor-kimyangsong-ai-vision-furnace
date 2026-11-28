import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
        <SchedulePage />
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
