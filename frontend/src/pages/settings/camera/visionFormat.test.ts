import { expect, test } from 'vitest'
import {
  COUNT_ROWS,
  formatHeight,
  formatLineDelta,
  formatModel,
  formatSeat,
  objectColorKey,
  objectLabel,
} from './visionFormat'

test('line delta over', () => expect(formatLineDelta(74, 123.33)).toBe('넘음 · +74 px (~123.3 mm)'))
test('line delta under', () => expect(formatLineDelta(-15, null)).toBe('선 아래 · -15 px'))
test('line delta over without mm', () => expect(formatLineDelta(12, null)).toBe('넘음 · +12 px'))

test('seat format', () => expect(formatSeat({ u: 8.7, v: 15.1 }, 'off_seat')).toBe('OFF SEAT u +8.7 v +15.1'))
test('seat format ok', () => expect(formatSeat({ u: 2.3, v: 1.7 }, 'ok')).toBe('OK u +2.3 v +1.7'))
test('seat format keeps negative sign', () => expect(formatSeat({ u: 1.2, v: -0.8 }, 'ok')).toBe('OK u +1.2 v -0.8'))

test('height reference', () => {
  expect(formatHeight(84.234)).toBe('~84.2 mm')
  expect(formatHeight(null)).toBe('--')
})

test('model line', () => expect(formatModel({ name: 'mock-detector', version: '0.1.0' }, 495.4)).toBe('mock-detector 0.1.0 · 495 ms'))

test('count rows follow the reference order and keys', () => {
  expect(COUNT_ROWS.map((r) => [r.key, r.label])).toEqual([
    ['single_pre', '단일 보철 · 소성 전'],
    ['single_post', '단일 보철 · 소성 후'],
    ['bridge_pre', '브릿지 · 소성 전'],
    ['bridge_post', '브릿지 · 소성 후'],
    ['hand', '손 (안전 경보)'],
  ])
})

test('box labels', () => {
  expect(objectLabel({ id: 1, kind: 'single', sinter: 'pre', bbox: [0, 0, 1, 1], score: 0.912 })).toBe('단일 0.91')
  expect(objectLabel({ id: 2, kind: 'bridge', sinter: 'post', bbox: [0, 0, 1, 1], score: 0.87 })).toBe('브릿지 0.87')
  expect(objectLabel({ id: 3, kind: 'hand', sinter: null, bbox: [0, 0, 1, 1], score: 0.95 })).toBe('손 0.95')
  expect(objectColorKey({ id: 2, kind: 'bridge', sinter: 'post', bbox: [0, 0, 1, 1], score: 0.87 })).toBe('bridge_post')
  expect(objectColorKey({ id: 3, kind: 'hand', sinter: null, bbox: [0, 0, 1, 1], score: 0.95 })).toBe('hand')
})
