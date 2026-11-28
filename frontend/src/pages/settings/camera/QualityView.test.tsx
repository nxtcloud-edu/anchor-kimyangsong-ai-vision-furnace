import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { QualityVerdict } from '../../../api/types'
import { QualityView } from './QualityView'

const DEFECT: QualityVerdict = { verdict: 'defect', defect_score: 0.91, reasons: ['균열'], title: '판정: 불량' }
const GOOD: QualityVerdict = {
  verdict: 'good',
  defect_score: 0.05,
  reasons: ['표면이 고르고 매끈함', '균열 · 흑점 없음'],
  title: '판정: 양품',
}
const CROP = {
  frameId: 'f1',
  frameWidth: 633,
  frameHeight: 607,
  bbox: [250, 194, 331, 319] as [number, number, number, number],
  defects: [[10, 18, 54, 100] as [number, number, number, number]],
}

test('quality defect card', () => {
  render(<QualityView verdict={DEFECT} crop={CROP} />)
  const card = screen.getByRole('status')
  expect(card).toHaveAttribute('data-tone', 'alarm')
  expect(within(card).getByText('판정: 불량')).toBeInTheDocument()
  expect(within(card).getByText('· 균열')).toBeInTheDocument()
  expect(screen.getByText('② ROI 크롭 확대')).toBeInTheDocument()
  expect(screen.getAllByTestId('defect-box')).toHaveLength(1)
})

test('quality good card lists the server reasons', () => {
  render(<QualityView verdict={GOOD} crop={{ ...CROP, defects: [] }} />)
  const card = screen.getByRole('status')
  expect(card).toHaveAttribute('data-tone', 'ok')
  expect(within(card).getByText('판정: 양품')).toBeInTheDocument()
  expect(within(card).getByText('· 표면이 고르고 매끈함')).toBeInTheDocument()
  expect(within(card).getByText('· 균열 · 흑점 없음')).toBeInTheDocument()
})

test('no target yet asks to tap a box', () => {
  render(<QualityView verdict={null} crop={null} />)
  expect(screen.getByText('판정할 보철물을 누르세요')).toBeInTheDocument()
})

test('error event shows 모델 응답 오류 card', () => {
  render(<QualityView verdict={null} crop={null} error="모델 응답 오류" />)
  expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'alarm')
  expect(screen.getByText('모델 응답 오류')).toBeInTheDocument()
})

test('② crop zoom uses the panel height (large magnified crop)', () => {
  render(<QualityView verdict={DEFECT} crop={CROP} />)
  const img = screen.getByTestId('crop-zoom')
  expect(parseFloat(img.style.height)).toBeGreaterThanOrEqual(185) // tall crown fills the box height
})
