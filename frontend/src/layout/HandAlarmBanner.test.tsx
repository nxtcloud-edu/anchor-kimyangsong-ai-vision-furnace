import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { useLive } from '../store/live'
import { HandAlarmBanner } from './HandAlarmBanner'

const stopBeep = vi.fn()
vi.mock('./beep', () => ({ startBeep: vi.fn(() => stopBeep) }))
const { startBeep } = await import('./beep')

beforeEach(() => {
  useLive.setState(useLive.getInitialState())
  vi.mocked(startBeep).mockClear()
  stopBeep.mockClear()
})

test('banner follows handAlert', () => {
  useLive.setState({ handAlert: true })
  render(<HandAlarmBanner />)
  expect(screen.getByText('경보 — 손 감지'))
  expect(screen.getByText('챔버 안에 손이 있습니다 — 안전을 확인하세요'))
  act(() => useLive.setState({ handAlert: false }))
  expect(screen.queryByText('경보 — 손 감지')).toBeNull()
})

test('banner beeps every second while the hand is in, and stops when it leaves', () => {
  render(<HandAlarmBanner />)
  expect(startBeep).not.toHaveBeenCalled()
  act(() => useLive.setState({ handAlert: true }))
  expect(startBeep).toHaveBeenCalledWith(1000)
  act(() => useLive.setState({ handAlert: false }))
  expect(stopBeep).toHaveBeenCalledOnce()
})
