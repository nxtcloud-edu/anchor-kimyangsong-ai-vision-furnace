import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { VisionEvent } from '../../../api/types'
import { useVisionRunner } from './useVisionRunner'

const toastMock = vi.hoisted(() => vi.fn())
vi.mock('../../../components/Toast', () => ({ toast: toastMock }))

const EVENT: VisionEvent = { mode: 'stack_height', frame_id: 'f1', result: null, judgement: null, error: null }

type Pending = { resolve: (ev: VisionEvent) => void; body: unknown }
let pending: Pending[] = []

beforeEach(() => {
  pending = []
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((res) => {
          pending.push({
            body: JSON.parse(String(init.body)),
            resolve: (ev) => res(new Response(JSON.stringify(ev), { status: 200 })),
          })
        }),
    ),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const calls = () => (fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length

test('continuous runner waits for previous', async () => {
  renderHook(() => useVisionRunner('stack_height', { continuous: true }))
  expect(calls()).toBe(1)
  await act(() => vi.advanceTimersByTimeAsync(2000))
  expect(calls()).toBe(1) // first request still open → no overlap

  await act(async () => pending[0].resolve(EVENT))
  await act(() => vi.advanceTimersByTimeAsync(999))
  expect(calls()).toBe(1)
  await act(() => vi.advanceTimersByTimeAsync(1))
  expect(calls()).toBe(2) // next run 1 s after the previous finished
})

test('manual runner runs once and exposes the event', async () => {
  const { result } = renderHook(() => useVisionRunner('stack_height', { continuous: false }))
  expect(result.current.busy).toBe(true)
  await act(async () => pending[0].resolve(EVENT))
  expect(result.current.event).toEqual(EVENT)
  expect(result.current.busy).toBe(false)
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(calls()).toBe(1)

  act(() => result.current.rerun())
  expect(calls()).toBe(2)
  expect(pending[1].body).toEqual({ mode: 'stack_height' })
})

test('quality waits for a target and sends it', async () => {
  const { rerender } = renderHook(({ id }) => useVisionRunner('quality', { continuous: false, targetId: id }), {
    initialProps: { id: undefined as number | undefined },
  })
  expect(calls()).toBe(0)
  rerender({ id: 3 })
  expect(calls()).toBe(1)
  expect(pending[0].body).toEqual({ mode: 'quality', target_object_id: 3 })
})

test('disabled runner never calls', async () => {
  renderHook(() => useVisionRunner('detection', { continuous: true, enabled: false }))
  await act(() => vi.advanceTimersByTimeAsync(3000))
  expect(calls()).toBe(0)
})

test('changing target while a request is open runs the new target after it', async () => {
  const { result, rerender } = renderHook(({ id }) => useVisionRunner('quality', { continuous: false, targetId: id }), {
    initialProps: { id: 1 as number | undefined },
  })
  rerender({ id: 3 })
  expect(calls()).toBe(1)
  await act(async () => pending[0].resolve({ ...EVENT, mode: 'quality', frame_id: 'stale' }))
  expect(result.current.event).toBeNull() // stale target result is dropped
  expect(calls()).toBe(2)
  expect(pending[1].body).toEqual({ mode: 'quality', target_object_id: 3 })
})

test('continuous HTTP failures toast once until a success and surface the error in the event', async () => {
  toastMock.mockClear()
  let fail = true
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      fail
        ? new Response(JSON.stringify({ detail: '서버 오류' }), { status: 500 })
        : new Response(JSON.stringify(EVENT), { status: 200 }),
    ),
  )
  const { result } = renderHook(() => useVisionRunner('stack_height', { continuous: true }))
  await act(() => vi.advanceTimersByTimeAsync(3500))
  expect(calls()).toBeGreaterThanOrEqual(3)
  expect(toastMock).toHaveBeenCalledTimes(1)
  expect(result.current.event?.error).toBe('서버 오류')

  fail = false
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(result.current.event).toEqual(EVENT)
  fail = true
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(toastMock).toHaveBeenCalledTimes(2) // a new failure streak toasts again
})
