import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { renderWithQuery, stubSettingsApi } from '../testUtils'
import { SafeModePage } from './SafeModePage'

afterEach(() => vi.unstubAllGlobals())

const patches = (calls: ReturnType<typeof stubSettingsApi>) => calls.filter((c) => c.method === 'PATCH')

test('safe mode custom bounds', async () => {
  stubSettingsApi()
  renderWithQuery(<SafeModePage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '30분' })).toHaveAttribute('aria-pressed', 'true'))
  fireEvent.click(screen.getByRole('button', { name: '직접 입력' }))
  const input = screen.getByRole('textbox')
  fireEvent.change(input, { target: { value: '800' } })
  fireEvent.blur(input)
  expect(input).toHaveValue('720')
  fireEvent.change(input, { target: { value: '1' } })
  fireEvent.blur(input)
  expect(input).toHaveValue('5')
})

test('enable with a preset saves nested patch', async () => {
  const calls = stubSettingsApi()
  renderWithQuery(<SafeModePage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled())
  expect(screen.getByText('세이프모드를 사용하지 않습니다.')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '사용' }))
  fireEvent.click(screen.getByRole('button', { name: '90분' }))
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(patches(calls)).toHaveLength(1))
  expect(patches(calls)[0].body).toEqual({ safe_mode: { enabled: true, wait_min: 90 } })
})

test('server 422 shows message', async () => {
  stubSettingsApi({ patchStatus: 422 })
  renderWithQuery(<SafeModePage />)
  await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('입력 범위를 확인하세요'))
})
