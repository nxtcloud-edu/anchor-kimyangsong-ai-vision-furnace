import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { StartConfirmModal } from './StartConfirmModal'

afterEach(() => vi.useRealTimers())

test('confirm auto-fires after 5s', () => {
  vi.useFakeTimers()
  const ok = vi.fn()
  render(<StartConfirmModal open seconds={5} onConfirm={ok} onCancel={() => {}} />)
  expect(screen.getByRole('button', { name: '확인 (5)' }))
  act(() => vi.advanceTimersByTime(2000))
  expect(screen.getByRole('button', { name: '확인 (3)' }))
  expect(ok).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(3000))
  expect(ok).toHaveBeenCalledOnce()
})

test('confirm click fires once; cancel does not confirm', () => {
  vi.useFakeTimers()
  const ok = vi.fn()
  const cancel = vi.fn()
  const { rerender } = render(<StartConfirmModal open seconds={5} onConfirm={ok} onCancel={cancel} />)
  fireEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(cancel).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: '확인 (5)' }))
  act(() => vi.advanceTimersByTime(6000))
  expect(ok).toHaveBeenCalledOnce()
  rerender(<StartConfirmModal open={false} seconds={5} onConfirm={ok} onCancel={cancel} />)
  expect(screen.queryByRole('dialog')).toBeNull()
})
