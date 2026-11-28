import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useLive } from '../store/live'
import { DemoPanel } from './DemoPanel'

const SCENARIOS = ['tray_pre_sinter', 'tray_post_sinter', 'hand_in_chamber', 'stack_ok', 'stack_too_tall', 'stack_off_seat']

function mockFetch(demoEnabled: boolean) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    if (!demoEnabled) return new Response('{"detail":"Not Found"}', { status: 404 })
    if (url === '/api/demo/scenarios') return new Response(JSON.stringify(SCENARIOS), { status: 200 })
    return new Response('{}', { status: 200 })
    void init
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  useLive.setState(useLive.getInitialState())
  window.history.pushState({}, '', '/')
})
afterEach(() => vi.unstubAllGlobals())

test('panel hidden when demo api 404', async () => {
  const fetchFn = mockFetch(false)
  render(<DemoPanel />)
  await waitFor(() => expect(fetchFn).toHaveBeenCalled())
  fireEvent.keyDown(window, { key: 'D', shiftKey: true })
  await act(async () => {})
  expect(screen.queryByTestId('demo-panel')).toBeNull()
})

test('Shift+D toggles panel and scenario click posts', async () => {
  const fetchFn = mockFetch(true)
  render(<DemoPanel />)
  expect(screen.queryByTestId('demo-panel')).toBeNull()
  await waitFor(() => expect(fetchFn).toHaveBeenCalled())
  fireEvent.keyDown(window, { key: 'D', shiftKey: true })
  const btn = await screen.findByRole('button', { name: 'hand_in_chamber' })
  expect(screen.getAllByTestId('demo-scenario')).toHaveLength(6)
  fireEvent.click(btn)
  await waitFor(() => {
    const call = fetchFn.mock.calls.find(([u]) => u === '/api/demo/scenario')
    expect(call).toBeTruthy()
    expect(JSON.parse(String(call![1]!.body))).toEqual({ name: 'hand_in_chamber' })
  })
  fireEvent.click(screen.getByRole('button', { name: '×600' }))
  await waitFor(() => {
    const call = fetchFn.mock.calls.find(([u]) => u === '/api/demo/speed')
    expect(JSON.parse(String(call![1]!.body))).toEqual({ factor: 600 })
  })
  fireEvent.click(screen.getByRole('button', { name: '다음 단계로 건너뛰기' }))
  await waitFor(() => expect(fetchFn.mock.calls.some(([u]) => u === '/api/demo/skip-stage')).toBe(true))
  fireEvent.keyDown(window, { key: 'D', shiftKey: true })
  expect(screen.queryByTestId('demo-panel')).toBeNull()
})

test('?demo=1 opens panel and active speed follows live speed', async () => {
  window.history.pushState({}, '', '/?demo=1')
  mockFetch(true)
  useLive.setState({ speed: 60 })
  render(<DemoPanel />)
  await screen.findByTestId('demo-panel')
  expect(screen.getByRole('button', { name: '×60' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'false')
})
