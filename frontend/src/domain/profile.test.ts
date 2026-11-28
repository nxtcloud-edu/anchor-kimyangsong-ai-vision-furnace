import { expect, test } from 'vitest'
import { formatHMS, profilePoints } from './profile'
import { ZIRCONIA_STAGES } from './testData'

test('zirconia profile', () => {
  const p = profilePoints(ZIRCONIA_STAGES)
  expect(p.at(-1)!.tMin).toBeCloseTo(361.75)
  expect(Math.max(...p.map((x) => x.c))).toBe(1530)
})

test('profile starts at ambient and follows ramp/hold corners', () => {
  const p = profilePoints(ZIRCONIA_STAGES)
  expect(p[0]).toEqual({ tMin: 0, c: 25 })
  expect(p[1].tMin).toBeCloseTo(43.75) // 25→900 @20
  expect(p[1].c).toBe(900)
  expect(p[2].tMin).toBeCloseTo(169.75) // 900→1530 @5
  expect(p[3].tMin).toBeCloseTo(289.75) // hold 120
})

test('formatHMS', () => expect(formatHMS(21750)).toBe('06:02:30'))

test('formatHMS clamps negatives and rounds', () => {
  expect(formatHMS(-5)).toBe('00:00:00')
  expect(formatHMS(59.6)).toBe('00:01:00')
})
