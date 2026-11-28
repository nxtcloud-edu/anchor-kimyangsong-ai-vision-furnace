import { act, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useLive } from '../../../store/live'
import type { FurnaceState } from '../../../api/types'
import { renderWithQuery } from '../testUtils'
import { stubRoutes } from '../testApi'
import { VacuumPage } from './VacuumPage'

afterEach(() => {
  vi.unstubAllGlobals()
  useLive.setState({ furnace: null })
})

const live = (f: Partial<FurnaceState>) => act(() => useLive.setState({ furnace: { status: 'idle', elapsed_s: 0, vacuum_pct: 0, ...f } as FurnaceState }))

test('vacuum shows server elapsed and pct, surviving a remount', () => {
  stubRoutes({})
  live({ status: 'vacuum_test', elapsed_s: 42.6, vacuum_pct: 70 })
  const first = renderWithQuery(<VacuumPage />)
  expect(screen.getByText('42')).toBeVisible()
  expect(screen.getByText('70')).toBeVisible()
  expect(screen.getByText('측정 중')).toBeVisible()
  first.unmount()
  renderWithQuery(<VacuumPage />)
  expect(screen.getByText('42')).toBeVisible()
})

test('vacuum start disabled while cleaning', () => {
  stubRoutes({})
  live({ status: 'cleaning' })
  renderWithQuery(<VacuumPage />)
  expect(screen.getByRole('button', { name: '진공 테스트 시작' })).toBeDisabled()
})
