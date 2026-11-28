import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { StackJudgement } from '../../../api/types'
import { StackPanel } from './StackPanel'

const TOO_TALL: StackJudgement = {
  status: 'too_tall',
  tiers: 2,
  over_px: 74,
  over_mm: 123.33,
  height_mm: 205.4,
  seat_offset: { u: 1.2, v: -0.8 },
  title: '경보 — TOO TALL',
  message: '위험선을 넘었습니다 — 적층을 낮추세요',
}
const OK: StackJudgement = {
  status: 'ok',
  tiers: 2,
  over_px: -15,
  over_mm: -3.26,
  height_mm: 84.23,
  seat_offset: { u: 2.5, v: 1.4 },
  title: '정상',
  message: '도가니가 받침에 바르게 놓였습니다',
}
const MODEL = { name: 'mock-stack-height', version: '1' }
const row = (label: string) => screen.getByText(label).closest('[data-row]') as HTMLElement

test('stack panel too tall', () => {
  render(<StackPanel judgement={TOO_TALL} model={MODEL} ms={474} />)
  const card = screen.getByRole('status')
  expect(card).toHaveAttribute('data-tone', 'alarm')
  expect(within(card).getByText('경보 — TOO TALL')).toBeInTheDocument()
  expect(within(card).getByText('위험선을 넘었습니다 — 적층을 낮추세요')).toBeInTheDocument()
  expect(row('CRUCIBLE')).toHaveTextContent('ALARM · TOO TALL')
  expect(row('위험선')).toHaveTextContent('넘음 · +74 px (~123.3 mm)')
  expect(row('도가니 단 수')).toHaveTextContent('2')
  expect(screen.getByText('mock-stack-height 1 · 474 ms')).toBeInTheDocument()
})

test('stack panel ok', () => {
  render(<StackPanel judgement={OK} model={MODEL} ms={510} />)
  expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'ok')
  expect(row('CRUCIBLE')).toHaveTextContent('POS OK · OK')
  expect(row('상태')).toHaveTextContent('정상 (ok)')
  expect(row('위치')).toHaveTextContent('OK u +2.5 v +1.4')
  expect(row('위험선')).toHaveTextContent('선 아래 · -15 px')
  expect(row('높이 (참고)')).toHaveTextContent('~84.2 mm')
})

test('stack panel off seat', () => {
  render(
    <StackPanel
      judgement={{ ...OK, status: 'off_seat', tiers: 1, seat_offset: { u: 8.7, v: 15.1 }, title: '경보 — 위치 이탈', message: '도가니가 받침에서 벗어났습니다 — 다시 올리세요' }}
      model={MODEL}
      ms={502}
    />,
  )
  expect(screen.getByText('경보 — 위치 이탈')).toBeInTheDocument()
  expect(row('CRUCIBLE')).toHaveTextContent('ALARM · OFF SEAT')
  expect(row('위치')).toHaveTextContent('OFF SEAT u +8.7 v +15.1')
})

test('error event shows 모델 응답 오류 card', () => {
  render(<StackPanel judgement={null} error="모델 응답 오류" />)
  expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'alarm')
  expect(screen.getByText('모델 응답 오류')).toBeInTheDocument()
  expect(row('높이 (참고)')).toHaveTextContent('--')
})
