import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useLive } from '../../../store/live'
import type { FurnaceState } from '../../../api/types'
import { renderWithQuery } from '../testUtils'
import { stubRoutes } from '../testApi'
import { CleaningPage } from './CleaningPage'

afterEach(() => {
  vi.unstubAllGlobals()
  useLive.setState({ furnace: null })
})

const live = (f: Partial<FurnaceState>) => act(() => useLive.setState({ furnace: { status: 'idle', elapsed_s: 0, ...f } as FurnaceState }))

test('cleaning start posts when idle', async () => {
  const calls = stubRoutes({})
  live({})
  renderWithQuery(<CleaningPage />)
  expect(screen.getByText('준비')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '가마청소 시작' }))
  await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/furnace/cleaning/start')).toBe(true))
})

test('cleaning start disabled while running', () => {
  stubRoutes({})
  live({ status: 'running' })
  renderWithQuery(<CleaningPage />)
  expect(screen.getByRole('button', { name: '가마청소 시작' })).toBeDisabled()
})

test('cleaning shows elapsed from live state', () => {
  stubRoutes({})
  live({ status: 'cleaning', elapsed_s: 65 })
  renderWithQuery(<CleaningPage />)
  expect(screen.getByText('65')).toBeVisible()
  expect(screen.getByText('SEC')).toBeVisible()
  expect(screen.getByText('진행 중')).toBeVisible()
})
