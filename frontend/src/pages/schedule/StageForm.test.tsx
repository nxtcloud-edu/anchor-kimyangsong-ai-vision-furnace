import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Stage } from '../../api/types'
import { StageForm } from './StageForm'

const heat: Stage = { name: '가열 2', kind: 'heat', target_c: 1530, rate_c_per_min: 5, hold_min: 120 }

test('stage form disables save on error', () => {
  const onApply = vi.fn()
  render(<StageForm title="T2 온도" stage={heat} onApply={onApply} onCancel={() => {}} />)
  const save = screen.getByRole('button', { name: '적용' })
  expect(save).toBeEnabled()

  fireEvent.change(screen.getByLabelText('목표 온도'), { target: { value: '1561' } })
  expect(screen.getByText('목표 온도는 최대 1,560°C입니다')).toBeInTheDocument()
  expect(save).toBeDisabled()

  fireEvent.change(screen.getByLabelText('목표 온도'), { target: { value: '1500' } })
  fireEvent.change(screen.getByLabelText('속도'), { target: { value: '0' } })
  expect(screen.getByText('속도는 0보다 커야 합니다')).toBeInTheDocument()
  expect(save).toBeDisabled()

  fireEvent.change(screen.getByLabelText('속도'), { target: { value: '8' } })
  expect(save).toBeEnabled()
  fireEvent.click(save)
  expect(onApply).toHaveBeenCalledWith({ ...heat, target_c: 1500, rate_c_per_min: 8 })
})

test('stage form disables the rate for dry and open stages', () => {
  const dry: Stage = { name: '건조', kind: 'dry', target_c: 10, rate_c_per_min: null, hold_min: 0 }
  const onCancel = vi.fn()
  render(<StageForm title="시작 온도" stage={dry} onApply={() => {}} onCancel={onCancel} />)
  expect(screen.getByLabelText('속도')).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(onCancel).toHaveBeenCalled()
})
