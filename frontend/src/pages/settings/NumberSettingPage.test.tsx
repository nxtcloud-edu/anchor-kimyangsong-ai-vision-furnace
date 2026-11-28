import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { IdleTempPage, NightPage, TempCalPage, TrayPage } from './simplePages'
import { renderWithQuery, stubSettingsApi } from './testUtils'

afterEach(() => vi.unstubAllGlobals())

const patches = (calls: ReturnType<typeof stubSettingsApi>) => calls.filter((c) => c.method === 'PATCH')

test('idle temp saves patch', async () => {
  const calls = stubSettingsApi()
  renderWithQuery(<IdleTempPage />)
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('300'))
  fireEvent.click(screen.getByRole('button', { name: '+' }))
  expect(screen.getByRole('textbox')).toHaveValue('310')
  fireEvent.click(screen.getByRole('button', { name: '유휴온도 설정' }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('저장했습니다'))
  expect(patches(calls)[0].body).toEqual({ idle_temp_c: 310 })
})

test('default button resets to 400 for tray', async () => {
  const calls = stubSettingsApi({ settings: { ...(await import('./testUtils')).SETTINGS, tray_limit_c: 450 } })
  renderWithQuery(<TrayPage />)
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('450'))
  fireEvent.click(screen.getByRole('button', { name: '기본값' }))
  expect(screen.getByRole('textbox')).toHaveValue('400')
  fireEvent.click(screen.getByRole('button', { name: '제한 온도 설정' }))
  await waitFor(() => expect(patches(calls)).toHaveLength(1))
  expect(patches(calls)[0].body).toEqual({ tray_limit_c: 400 })
})

test('temp offset resets to 0 and accepts negatives', async () => {
  const calls = stubSettingsApi()
  renderWithQuery(<TempCalPage />)
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('0'))
  fireEvent.click(screen.getByRole('button', { name: '−' }))
  expect(screen.getByRole('textbox')).toHaveValue('-1')
  fireEvent.click(screen.getByRole('button', { name: '온도보정 적용' }))
  await waitFor(() => expect(patches(calls)).toHaveLength(1))
  expect(patches(calls)[0].body).toEqual({ temp_offset_c: -1 })
  fireEvent.click(screen.getByRole('button', { name: '보정값 초기화' }))
  expect(screen.getByRole('textbox')).toHaveValue('0')
})

test('night start posts after apply', async () => {
  const calls = stubSettingsApi()
  renderWithQuery(<NightPage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '설정값 적용' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: '+' }))
  fireEvent.click(screen.getByRole('button', { name: '나이트모드 시작' }))
  await waitFor(() => expect(calls.some((c) => c.url === '/api/furnace/night/start')).toBe(true))
  const order = calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.url}`)
  expect(order).toEqual(['PATCH /api/settings', 'POST /api/furnace/night/start'])
  expect(patches(calls)[0].body).toEqual({ night_hold_c: 110 })
})

test('night apply alone does not start', async () => {
  const calls = stubSettingsApi()
  renderWithQuery(<NightPage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '설정값 적용' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: '설정값 적용' }))
  await waitFor(() => expect(patches(calls)).toHaveLength(1))
  expect(calls.some((c) => c.url.includes('night/start'))).toBe(false)
})

test('server 422 shows message and night start is not posted', async () => {
  const calls = stubSettingsApi({ patchStatus: 422 })
  renderWithQuery(<NightPage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '설정값 적용' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: '나이트모드 시작' }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('입력 범위를 확인하세요'))
  expect(calls.some((c) => c.url.includes('night/start'))).toBe(false)
})
