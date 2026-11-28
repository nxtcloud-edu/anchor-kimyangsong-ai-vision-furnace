import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { renderWithQuery } from '../testUtils'
import { DEVICE, stubRoutes } from '../testApi'
import { DevicePage } from './DevicePage'

afterEach(() => vi.unstubAllGlobals())

test('device copy ip', async () => {
  stubRoutes({ 'GET /api/system/device': DEVICE })
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  renderWithQuery(<DevicePage />)
  await waitFor(() => expect(screen.getByText('AVX-2026-0001')).toBeVisible())
  fireEvent.click(screen.getByRole('button', { name: 'IP 주소 복사' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('192.168.0.50'))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('IP 주소를 복사했습니다'))
})
