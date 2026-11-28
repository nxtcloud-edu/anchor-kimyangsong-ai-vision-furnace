import { expect, test } from 'vitest'
import type { Stage } from '../api/types'
import {
  STAGE_TABS,
  heatStageCount,
  setHeatStageCount,
  stageIndexForTab,
  validateStage,
} from './stages'
import { ZIRCONIA_STAGES } from './testData'

const heat: Stage = { name: '가열 1', kind: 'heat', target_c: 900, rate_c_per_min: 20, hold_min: 0 }

test('heat count 2→3 clones last heat', () => {
  const s = setHeatStageCount(ZIRCONIA_STAGES, 3)
  expect(s.map((x) => x.name)).toEqual(['건조', '가열 1', '가열 2', '가열 3', '냉각 1', '냉각 2', '오픈 온도'])
  expect(s[3]).toEqual({ ...ZIRCONIA_STAGES[2], name: '가열 3' })
  expect(heatStageCount(s)).toBe(3)
})

test('heat count 2→1 drops 가열 2', () => {
  const s = setHeatStageCount(ZIRCONIA_STAGES, 1)
  expect(s.map((x) => x.name)).toEqual(['건조', '가열 1', '냉각 1', '냉각 2', '오픈 온도'])
  expect(s[1]).toEqual(ZIRCONIA_STAGES[1])
})

test('heat count keeps dry, cool and open stages and does not mutate the input', () => {
  const before = structuredClone(ZIRCONIA_STAGES)
  const s = setHeatStageCount(ZIRCONIA_STAGES, 4)
  expect(s.map((x) => x.name)).toEqual(['건조', '가열 1', '가열 2', '가열 3', '가열 4', '냉각 1', '냉각 2', '오픈 온도'])
  expect(ZIRCONIA_STAGES).toEqual(before)
  expect(setHeatStageCount(ZIRCONIA_STAGES, 2)).toEqual(ZIRCONIA_STAGES)
})

test('validate max temp', () => {
  expect(validateStage({ ...heat, target_c: 1561 })).toBe('목표 온도는 최대 1,560°C입니다')
  expect(validateStage({ ...heat, target_c: 1560 })).toBeNull()
})

test('validate rate for heat and cool only', () => {
  expect(validateStage({ ...heat, rate_c_per_min: 0 })).toBe('속도는 0보다 커야 합니다')
  expect(validateStage({ ...heat, kind: 'cool', rate_c_per_min: -5 })).toBe('속도는 0보다 커야 합니다')
  expect(validateStage({ ...heat, kind: 'cool', rate_c_per_min: null })).toBe('속도는 0보다 커야 합니다')
  expect(validateStage({ ...heat, kind: 'dry', rate_c_per_min: null })).toBeNull()
  expect(validateStage({ ...heat, kind: 'open', rate_c_per_min: null })).toBeNull()
})

test('stage tabs map to stages; missing ones are -1', () => {
  expect(STAGE_TABS).toEqual(['시작', '가열 1', '가열 2', '가열 3', '가열 4', '냉각 1', '냉각 2', '오픈 온도'])
  expect(STAGE_TABS.map((t) => stageIndexForTab(ZIRCONIA_STAGES, t))).toEqual([0, 1, 2, -1, -1, 3, 4, 5])
})
