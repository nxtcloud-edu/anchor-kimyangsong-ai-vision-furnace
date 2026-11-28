import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { NumberStepper } from './NumberStepper'

test('stepper clamps at max', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<NumberStepper value={600} min={300} max={600} step={10} unit="°C" onChange={onChange} />)
  await user.click(screen.getByRole('button', { name: '+' }))
  expect(onChange).not.toHaveBeenCalled()
})

test('stepper steps within range', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<NumberStepper value={300} min={300} max={600} step={10} unit="°C" onChange={onChange} />)
  await user.click(screen.getByRole('button', { name: '+' }))
  expect(onChange).toHaveBeenCalledWith(310)
})

test('stepper typed value clamps to min', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<NumberStepper value={400} min={300} max={600} step={10} unit="°C" onChange={onChange} />)
  const input = screen.getByRole('textbox')
  await user.clear(input)
  await user.type(input, '250{Enter}')
  expect(onChange).toHaveBeenLastCalledWith(300)
})
