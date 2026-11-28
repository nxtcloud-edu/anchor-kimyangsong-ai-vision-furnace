import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import { useLive } from '../store/live'
import { TopBar } from './TopBar'

function renderBar(path = '/settings/idletemp') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <TopBar />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useLive.setState(useLive.getInitialState())
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

test('TopBar shows disconnected', () => {
  useLive.setState({ connection: 'closed' })
  renderBar()
  expect(screen.getByText('연결 끊김')).toBeInTheDocument()
})

test('TopBar shows connected, schedule, integer temp', () => {
  useLive.setState({
    connection: 'open',
    furnace: { schedule_name: '지르코니아 표준 1530', temp_c: 25.6 } as never,
  })
  renderBar()
  expect(screen.getByText('연결됨')).toBeInTheDocument()
  expect(screen.getByText('지르코니아 표준 1530')).toBeInTheDocument()
  expect(screen.getByText('26°C')).toBeInTheDocument()
})

test('TopBar shows ko-KR 12h clock', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 27, 16, 41))
  renderBar()
  expect(screen.getByText('오후 4:41')).toBeInTheDocument()
  vi.useRealTimers()
})

test('TopBar highlights the active tab', () => {
  renderBar('/schedule/new')
  expect(screen.getByRole('link', { name: /스케줄/ })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: /홈/ })).not.toHaveAttribute('aria-current')
})
