import type { Stage } from '../api/types'

/** Mirror of backend `ZIRCONIA_1530` (app/furnace/schedule.py) for tests and fixtures. */
export const ZIRCONIA_STAGES: Stage[] = [
  { name: '건조', kind: 'dry', target_c: 10, rate_c_per_min: null, hold_min: 0 },
  { name: '가열 1', kind: 'heat', target_c: 900, rate_c_per_min: 20, hold_min: 0 },
  { name: '가열 2', kind: 'heat', target_c: 1530, rate_c_per_min: 5, hold_min: 120 },
  { name: '냉각 1', kind: 'cool', target_c: 900, rate_c_per_min: 15, hold_min: 0 },
  { name: '냉각 2', kind: 'cool', target_c: 300, rate_c_per_min: 20, hold_min: 0 },
  { name: '오픈 온도', kind: 'open', target_c: 300, rate_c_per_min: null, hold_min: 0 },
]
