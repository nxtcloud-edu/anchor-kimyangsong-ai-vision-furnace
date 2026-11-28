import type { Stage } from '../../api/types'
import { maxTemp } from '../../domain/stages'
import type { StageField } from './StageForm'

/**
 * Schematic layout of the schedule graph (ref 017). The x axis is not time: every plateau and ramp
 * gets a fixed width (then everything is scaled to fit), so each stage keeps room for its chips.
 * All coordinates are pixels inside the graph card.
 */

export const GRAPH_W = 901
export const GRAPH_H = 570
export const PLOT_LEFT = 66
export const PLOT_RIGHT = 866
export const Y_TOP = 76 // 1800 °C
export const Y_ZERO = 497 // 0 °C
export const Y_MAX_C = 1800

export const yOf = (c: number) => Y_ZERO - (c * (Y_ZERO - Y_TOP)) / Y_MAX_C

export type LineKind = 'dry' | 'heat' | 'cool'
export type ChipVariant = 'rate' | 'temp' | 'hold'

export type GraphChip = {
  key: string
  stageIndex: number
  field: StageField
  variant: ChipVariant
  title: string
  value: number
  unit: string
  /** Title drawn in orange: the highest target. */
  hot: boolean
  left: number
  top: number
  width: number
}

export type GraphLayout = {
  /** Corner points in plot x (0..PLOT_RIGHT-PLOT_LEFT) and °C. */
  vertices: { x: number; c: number }[]
  /** Colour of the segment from vertices[i] to vertices[i + 1]. */
  segments: LineKind[]
  dots: { left: number; top: number }[]
  chips: GraphChip[]
  durations: { key: string; left: number; top: number; text: string }[]
}

const W_DRY = 110
const W_PLATEAU = 140
const W_OPEN = 120
const W_RAMP: Record<Stage['kind'], number> = { dry: 0, heat: 48, cool: 28, open: 28 }

export const CHIP_W: Record<ChipVariant, number> = { rate: 116, temp: 114, hold: 92 }
const CHIP_W_START = 96
const CHIP_H = 69
/** Hold chips sit slightly left of the plateau centre (ref 017). */
const HOLD_OFFSET = 54
/** Chips never start above this line (ref 017: the T2 온도 chip is pulled down to it). */
const CHIP_MIN_TOP = 22

const lineKind = (s: Stage): LineKind => (s.kind === 'dry' ? 'dry' : s.kind === 'heat' ? 'heat' : 'cool')

type Plateau = { stageIndex: number; x0: number; x1: number; c: number }
type Ramp = { stageIndex: number; x0: number; x1: number; c0: number; c1: number }

/** The last cool stage draws no plateau of its own when the open stage continues at the same temperature. */
function mergesIntoOpen(stages: Stage[], i: number): boolean {
  const s = stages[i]
  const next = stages[i + 1]
  return s.kind === 'cool' && s.hold_min === 0 && next?.kind === 'open' && next.target_c === s.target_c
}

export function layoutGraph(stages: Stage[], ambient = 25): GraphLayout {
  const raw: { x: number; c: number; kind: LineKind }[] = []
  const plateaus: Plateau[] = []
  const ramps: Ramp[] = []

  let x = 0
  let level = stages[0]?.kind === 'dry' ? stages[0].target_c : ambient
  raw.push({ x, c: level, kind: 'dry' })

  stages.forEach((s, i) => {
    const kind = lineKind(s)
    if (s.kind === 'dry') {
      level = s.target_c
      raw.at(-1)!.c = level
      plateaus.push({ stageIndex: i, x0: x, x1: x + W_DRY, c: level })
      x += W_DRY
      raw.push({ x, c: level, kind })
      return
    }
    if (s.target_c !== level) {
      ramps.push({ stageIndex: i, x0: x, x1: x + W_RAMP[s.kind], c0: level, c1: s.target_c })
      x += W_RAMP[s.kind]
      level = s.target_c
      raw.push({ x, c: level, kind })
    }
    if (mergesIntoOpen(stages, i)) return
    const w = s.kind === 'open' ? W_OPEN : W_PLATEAU
    plateaus.push({ stageIndex: i, x0: x, x1: x + w, c: level })
    x += w
    raw.push({ x, c: level, kind })
  })

  const scale = x > 0 ? (PLOT_RIGHT - PLOT_LEFT) / x : 1
  const px = (v: number) => PLOT_LEFT + v * scale
  const vertices = raw.map((v) => ({ x: v.x * scale, c: v.c }))
  const segments = raw.slice(1).map((v) => v.kind)
  const dots = raw.slice(1, -1).map((v) => ({ left: px(v.x), top: yOf(v.c) }))

  const peak = maxTemp(stages)
  const ordinal = stages.map((s, i) => stages.slice(0, i + 1).filter((t) => t.kind === s.kind).length)
  const chips: GraphChip[] = []
  const chip = (
    stageIndex: number,
    variant: ChipVariant,
    title: string,
    left: number,
    top: number,
    width = CHIP_W[variant],
  ) => {
    const s = stages[stageIndex]
    const field: StageField = variant === 'temp' ? 'target' : variant
    const value = variant === 'rate' ? (s.rate_c_per_min ?? 0) : variant === 'temp' ? s.target_c : s.hold_min
    const unit = variant === 'rate' ? '°C/분' : variant === 'temp' ? '°C' : '분'
    const hot = variant === 'temp' && s.kind === 'heat' && s.target_c === peak
    chips.push({
      key: `${stageIndex}-${variant}`,
      stageIndex,
      field,
      variant,
      title,
      value,
      unit,
      hot,
      left,
      top: Math.max(CHIP_MIN_TOP, top),
      width,
    })
  }

  for (const p of plateaus) {
    const s = stages[p.stageIndex]
    const y = yOf(p.c)
    const k = ordinal[p.stageIndex]
    const mid = (px(p.x0) + px(p.x1)) / 2
    if (s.kind === 'dry') chip(p.stageIndex, 'temp', '시작 온도', px(p.x0) + 2, y - CHIP_H - 62, CHIP_W_START)
    if (s.kind === 'heat') {
      chip(p.stageIndex, 'temp', `T${k} 온도`, px(p.x0) + 4, y - CHIP_H - 60)
      chip(p.stageIndex, 'hold', `T${k} 유지 시간`, mid - HOLD_OFFSET, y - 34)
    }
    if (s.kind === 'cool') {
      chip(p.stageIndex, 'temp', `냉각 ${k} 온도`, px(p.x0) + 3, y - CHIP_H - 60)
      chip(p.stageIndex, 'hold', '유지 시간', mid - HOLD_OFFSET, y - 34)
    }
    if (s.kind === 'open') chip(p.stageIndex, 'temp', '오픈 온도', px(p.x0) - 2, y - CHIP_H - 63)
  }

  const durations: GraphLayout['durations'] = []
  for (const r of ramps) {
    const s = stages[r.stageIndex]
    const k = ordinal[r.stageIndex]
    const x0 = px(r.x0)
    const x1 = px(r.x1)
    const y0 = yOf(r.c0)
    const y1 = yOf(r.c1)
    // Rate chips sit just above the neighbouring temperature chip: the previous plateau's for a
    // heating ramp, the next plateau's for a cooling one.
    if (s.kind === 'heat') chip(r.stageIndex, 'rate', `T${k} 상승 속도`, x0 + 3 - CHIP_W.rate, y0 - 2 * CHIP_H - 69)
    if (s.kind === 'cool') chip(r.stageIndex, 'rate', '냉각 속도', x0 + 14, y1 - 2 * CHIP_H - 67)
    const rate = s.kind === 'open' ? s.rate_c_per_min || 20 : s.rate_c_per_min
    if (rate && rate > 0) {
      const mx = (x0 + x1) / 2
      const my = (y0 + y1) / 2
      const text = `${Math.round(Math.abs(r.c1 - r.c0) / rate)}분`
      const up = r.c1 > r.c0
      durations.push({ key: `d${r.stageIndex}`, left: mx + (up ? 17 : -43), top: my + (up ? -35 : -23), text })
    }
  }

  return { vertices, segments, dots, chips, durations }
}
