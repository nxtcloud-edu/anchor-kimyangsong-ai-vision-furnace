import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useLive } from '../store/live'
import { useLiveSocket } from './useLiveSocket'

class MockWebSocket {
  static instances: MockWebSocket[] = []
  url: string
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }
  close() {}
  open() {
    act(() => this.onopen?.())
  }
  drop() {
    act(() => this.onclose?.())
  }
  send(msg: unknown) {
    act(() => this.onmessage?.({ data: JSON.stringify(msg) }))
  }
}

beforeEach(() => {
  MockWebSocket.instances = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', MockWebSocket)
  useLive.setState(useLive.getInitialState())
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const latest = () => MockWebSocket.instances[MockWebSocket.instances.length - 1]

test('socket reconnects with backoff', () => {
  renderHook(() => useLiveSocket('/ws'))
  expect(MockWebSocket.instances).toHaveLength(1)
  latest().open()
  expect(useLive.getState().connection).toBe('open')

  latest().drop()
  expect(useLive.getState().connection).toBe('closed')
  act(() => vi.advanceTimersByTime(999))
  expect(MockWebSocket.instances).toHaveLength(1)
  act(() => vi.advanceTimersByTime(1))
  expect(MockWebSocket.instances).toHaveLength(2)

  latest().drop()
  act(() => vi.advanceTimersByTime(1999))
  expect(MockWebSocket.instances).toHaveLength(2)
  act(() => vi.advanceTimersByTime(1))
  expect(MockWebSocket.instances).toHaveLength(3)
})

test('socket backoff caps at 10 s and resets after open', () => {
  renderHook(() => useLiveSocket('/ws'))
  const delays = [1000, 2000, 4000, 8000, 10000, 10000]
  for (const [i, d] of delays.entries()) {
    latest().drop()
    act(() => vi.advanceTimersByTime(d - 1))
    expect(MockWebSocket.instances).toHaveLength(i + 1)
    act(() => vi.advanceTimersByTime(1))
    expect(MockWebSocket.instances).toHaveLength(i + 2)
  }
  latest().open()
  latest().drop()
  act(() => vi.advanceTimersByTime(1000))
  expect(MockWebSocket.instances).toHaveLength(delays.length + 2)
})

test('socket builds absolute ws url from relative path', () => {
  renderHook(() => useLiveSocket('/ws'))
  expect(latest().url).toBe(`ws://${window.location.host}/ws`)
})

test('socket routes alarm message', () => {
  renderHook(() => useLiveSocket('/ws'))
  latest().open()
  latest().send({ type: 'alarm', data: { hand: true } })
  expect(useLive.getState().handAlert).toBe(true)
})

test('socket routes hello, furnace and vision messages', () => {
  renderHook(() => useLiveSocket('/ws'))
  latest().open()
  latest().send({ type: 'hello', data: { hand: true, speed: 60 } })
  expect(useLive.getState().handAlert).toBe(true)
  expect(useLive.getState().speed).toBe(60)
  latest().send({ type: 'furnace', data: { status: 'running', schedule_name: 'A', temp_c: 512.7 } })
  expect(useLive.getState().furnace?.schedule_name).toBe('A')
  latest().send({ type: 'vision', data: { mode: 'quality', frame_id: 'f1', result: null, judgement: null } })
  expect(useLive.getState().vision.quality?.frame_id).toBe('f1')
})

test('unmount stops reconnecting', () => {
  const { unmount } = renderHook(() => useLiveSocket('/ws'))
  unmount()
  latest().drop()
  act(() => vi.advanceTimersByTime(20000))
  expect(MockWebSocket.instances).toHaveLength(1)
})

test('scenario message clears vision results and bumps the scenario counter', () => {
  renderHook(() => useLiveSocket('/ws'))
  latest().open()
  useLive.setState({ vision: { detection: { mode: 'detection', frame_id: 'f', result: null, judgement: null, error: null } } })
  const seq = useLive.getState().scenarioSeq
  latest().send({ type: 'scenario', data: { name: 'hand_in_chamber' } })
  expect(useLive.getState().vision).toEqual({})
  expect(useLive.getState().scenarioSeq).toBe(seq + 1)
})
