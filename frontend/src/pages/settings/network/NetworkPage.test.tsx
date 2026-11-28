import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { renderWithQuery } from '../testUtils'
import { DEVICE, NETWORKS, stubRoutes } from '../testApi'
import { NetworkPage } from './NetworkPage'

afterEach(() => vi.unstubAllGlobals())

const routes = {
  'GET /api/system/networks': NETWORKS,
  'GET /api/system/device': DEVICE,
  'GET /api/settings': { wifi_enabled: true },
  'POST /api/system/networks/connect': NETWORKS,
}

test('network lists and connects', async () => {
  const calls = stubRoutes(routes)
  renderWithQuery(<NetworkPage />)
  await waitFor(() => expect(screen.getByText('Free_WiFi')).toBeVisible())
  for (const s of ['HAEWOO-OFFICE', 'HAEWOO-GUEST', 'DentalLab_2G', 'Free_WiFi']) expect(screen.getAllByText(s).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: /DentalLab_2G/ }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(dialog.querySelector('input')!, { target: { value: 'secret1' } })
  fireEvent.click(screen.getByRole('button', { name: '연결' }))
  await waitFor(() => expect(calls.find((c) => c.url === '/api/system/networks/connect')).toBeTruthy())
  expect(calls.find((c) => c.url === '/api/system/networks/connect')!.body).toEqual({ ssid: 'DentalLab_2G', password: 'secret1' })
})

test('open network connects without a password dialog', async () => {
  const calls = stubRoutes(routes)
  renderWithQuery(<NetworkPage />)
  await waitFor(() => expect(screen.getByText('Free_WiFi')).toBeVisible())
  fireEvent.click(screen.getByRole('button', { name: /Free_WiFi/ }))
  await waitFor(() => expect(calls.find((c) => c.url === '/api/system/networks/connect')).toBeTruthy())
  expect(screen.queryByRole('dialog')).toBeNull()
})
