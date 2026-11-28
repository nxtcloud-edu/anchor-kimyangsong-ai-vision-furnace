import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, ApiError } from '../../api/client'
import type { Schedule } from '../../api/types'
import { Toaster } from '../../components/Toast'
import { ZIRCONIA_STAGES } from '../../domain/testData'
import { useSelection } from '../../store/selection'
import { ScheduleEditPage } from './ScheduleEditPage'

const SCHEDULES: Schedule[] = [{ id: 1, name: '지르코니아 표준 1530', folder: '', favorite: true, stages: ZIRCONIA_STAGES }]

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/schedule/new" element={<ScheduleEditPage />} />
          <Route path="/schedule/:id/edit" element={<ScheduleEditPage />} />
          <Route path="/schedule" element={<p>스케줄 화면</p>} />
        </Routes>
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useSelection.setState(useSelection.getInitialState())
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(SCHEDULES), { status: 200 })))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('edit: tabs, max-temperature validation and 409 toast', async () => {
  const put = vi.spyOn(api, 'put').mockRejectedValue(new ApiError(409, '실행 중인 스케줄은 수정하거나 삭제할 수 없습니다'))
  renderAt('/schedule/1/edit')
  expect(await screen.findByDisplayValue('지르코니아 표준 1530')).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: '가열 3' })).toBeDisabled()
  expect(screen.getByLabelText('상승·하강 속도')).toBeDisabled() // 시작 = dry

  fireEvent.click(screen.getByRole('tab', { name: '가열 2' }))
  expect(screen.getByLabelText('목표 온도')).toHaveValue('1530')
  fireEvent.change(screen.getByLabelText('목표 온도'), { target: { value: '1561' } })
  expect(screen.getByText('목표 온도는 최대 1,560°C입니다')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '스케줄 저장' })).toBeDisabled()

  fireEvent.change(screen.getByLabelText('목표 온도'), { target: { value: '1550' } })
  fireEvent.click(screen.getByRole('button', { name: '스케줄 저장' }))
  expect(await screen.findByText('실행 중인 스케줄은 수정하거나 삭제할 수 없습니다')).toBeInTheDocument()
  expect(put.mock.calls[0][1]).toMatchObject({ id: 1, stages: expect.arrayContaining([expect.objectContaining({ name: '가열 2', target_c: 1550 })]) })

  fireEvent.click(screen.getByRole('button', { name: '변경 취소' }))
  expect(screen.getByLabelText('목표 온도')).toHaveValue('1530')
})

test('new: saves with POST, selects it and returns to the schedule screen', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({ ...SCHEDULES[0], id: 7, name: '내 스케줄' })
  renderAt('/schedule/new')
  const name = await screen.findByDisplayValue('새 스케줄')
  expect(screen.getByDisplayValue('내부 저장소 / 스케줄')).toBeInTheDocument()
  fireEvent.change(name, { target: { value: '내 스케줄' } })
  fireEvent.click(screen.getByRole('button', { name: '스케줄 저장' }))
  expect(await screen.findByText('스케줄 화면')).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith('/schedules', expect.objectContaining({ id: null, name: '내 스케줄', folder: '' }))
  expect(useSelection.getState().selectedScheduleId).toBe(7)
})
