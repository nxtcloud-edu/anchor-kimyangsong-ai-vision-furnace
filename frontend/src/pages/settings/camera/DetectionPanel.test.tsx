import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { DetectionSummary } from '../../../api/types'
import { DetectionPanel } from './DetectionPanel'

const HAND: DetectionSummary = {
  status: 'hand_alert',
  title: '경보 — 손 감지',
  message: '챔버 안에 손이 있습니다 — 안전을 확인하세요',
  hand_alert: true,
  counts: { single_pre: 4, single_post: 0, bridge_pre: 3, bridge_post: 0, hand: 1 },
}
const MODEL = { name: 'mock-detector', version: '0.1.0' }

const row = (label: string) => screen.getByText(label).closest('[data-row]') as HTMLElement

test('detection panel rows', () => {
  render(<DetectionPanel summary={HAND} model={MODEL} ms={495} />)
  expect(within(row('브릿지 · 소성 전')).getByText('3')).toBeInTheDocument()
  expect(within(row('단일 보철 · 소성 전')).getByText('4')).toBeInTheDocument()
  expect(within(row('손 (안전 경보)')).getByText('1')).toBeInTheDocument()
  expect(screen.getByText('mock-detector 0.1.0 · 495 ms')).toBeInTheDocument()
})

test('hand alert shows the server title and message in a red card', () => {
  render(<DetectionPanel summary={HAND} model={MODEL} ms={495} />)
  const card = screen.getByRole('status')
  expect(card).toHaveAttribute('data-tone', 'alarm')
  expect(within(card).getByText('경보 — 손 감지')).toBeInTheDocument()
  expect(within(card).getByText('챔버 안에 손이 있습니다 — 안전을 확인하세요')).toBeInTheDocument()
})

test('ok detection shows a green card and dims zero rows', () => {
  render(
    <DetectionPanel
      summary={{ ...HAND, status: 'ok', hand_alert: false, title: '검출 완료', message: '보철물을 찾아 종류와 소성 상태를 구분했습니다', counts: { ...HAND.counts, hand: 0 } }}
      model={MODEL}
      ms={495}
    />,
  )
  expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'ok')
  expect(screen.getByText('검출 완료')).toBeInTheDocument()
  expect(row('브릿지 · 소성 후')).toHaveAttribute('data-zero', 'true')
  expect(row('브릿지 · 소성 전')).toHaveAttribute('data-zero', 'false')
})

test('waiting for the first result shows 분석 중… with dashes', () => {
  render(<DetectionPanel summary={null} busy />)
  expect(screen.getByText('분석 중…')).toBeInTheDocument()
  expect(within(row('단일 보철 · 소성 전')).getByText('–')).toBeInTheDocument()
})

test('error event shows 모델 응답 오류 card', () => {
  render(<DetectionPanel summary={null} error="모델 응답 오류" />)
  const card = screen.getByRole('status')
  expect(card).toHaveAttribute('data-tone', 'alarm')
  expect(within(card).getByText('모델 응답 오류')).toBeInTheDocument()
})
