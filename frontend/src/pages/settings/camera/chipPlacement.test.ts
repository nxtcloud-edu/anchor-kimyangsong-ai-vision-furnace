import { expect, test } from 'vitest'
import { placeChip, screenRectToFrame, type Rect } from './chipPlacement'

const FRAME = { frameW: 1280, frameH: 720 }
const base = { w: 80, h: 20, ...FRAME }

test('default: chip sits outside, above the top-left corner', () => {
  expect(placeChip({ ...base, box: [500, 300, 600, 400], avoid: [] })).toEqual({ x: 500, y: 280 })
})

test('top-left blocked by a control → top-right outside', () => {
  const avoid: Rect[] = [[450, 250, 560, 299]]
  expect(placeChip({ ...base, box: [500, 300, 700, 400], avoid })).toEqual({ x: 620, y: 280 })
})

test('box touching the frame top → inside top-left', () => {
  expect(placeChip({ ...base, box: [500, 0, 700, 300], avoid: [] })).toEqual({ x: 500, y: 0 })
})

test('hand box at the frame corner under the ROI pill → inside top-right', () => {
  const roiPill: Rect = [0, 0, 300, 120]
  expect(placeChip({ ...base, box: [0, 0, 666, 378], avoid: [roiPill] })).toEqual({ x: 586, y: 0 })
})

test('whole top edge blocked → bottom-left outside, then bottom-left inside', () => {
  const topBand: Rect = [0, 0, 1280, 330]
  expect(placeChip({ ...base, box: [500, 320, 700, 400], avoid: [topBand] })).toEqual({ x: 500, y: 400 })
  expect(placeChip({ ...base, box: [500, 320, 700, 720], avoid: [topBand] })).toEqual({ x: 500, y: 700 })
})

test('nothing free → least-covered in-frame candidate', () => {
  const all: Rect[] = [[0, 0, 1280, 720]]
  const p = placeChip({ ...base, box: [500, 300, 700, 400], avoid: all })
  expect(p.x).toBeGreaterThanOrEqual(0)
  expect(p.y).toBeGreaterThanOrEqual(0)
})

test('screen rect → frame units through the letterbox', () => {
  // 1280×720 into 810×488: scale 810/1280, image 455.6 px tall, top band (488-455.6)/2 ≈ 16.2 px
  const r = screenRectToFrame([16, 16, 202, 80], [0, 0, 1280, 720], 810, 488)
  expect(r[0]).toBeCloseTo(16 * (1280 / 810), 1)
  expect(r[1]).toBeCloseTo((16 - 16.2) * (1280 / 810), 0)
  expect(r[2]).toBeCloseTo(202 * (1280 / 810), 1)
})
