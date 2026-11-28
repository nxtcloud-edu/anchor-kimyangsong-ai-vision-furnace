import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { renderWithQuery } from '../testUtils'
import { DEVICE, stubRoutes } from '../testApi'
import { UpdatePage } from './UpdatePage'

afterEach(() => vi.unstubAllGlobals())

const routes = {
  'GET /api/system/device': DEVICE,
  'POST /api/system/update/check': { latest: true, message: '최신 상태입니다' },
}

test('update check toast', async () => {
  stubRoutes(routes)
  renderWithQuery(<UpdatePage />)
  await waitFor(() => expect(screen.getByText('2.2.0')).toBeVisible())
  fireEvent.click(screen.getByRole('button', { name: '온라인 업데이트 확인' }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('최신 상태입니다'))
})

test('reset requires confirmation', async () => {
  const calls = stubRoutes(routes)
  renderWithQuery(<UpdatePage />)
  fireEvent.click(screen.getByRole('button', { name: '소프트웨어 초기화' }))
  expect(calls.some((c) => c.url === '/api/system/reset')).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: '초기화' }))
  await waitFor(() => expect(calls.some((c) => c.url === '/api/system/reset')).toBe(true))
})
