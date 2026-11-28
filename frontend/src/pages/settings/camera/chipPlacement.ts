import type { ViewRect } from './roi'

/** Axis-aligned rect [x1, y1, x2, y2]. */
export type Rect = [number, number, number, number]

type Args = {
  box: Rect
  /** Chip size in frame units. */
  w: number
  h: number
  frameW: number
  frameH: number
  /** Areas covered by on-screen controls, in frame units. */
  avoid: Rect[]
}

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))

/**
 * Where to put a box's label chip so controls never hide it. Tries, in order: above the top-left
 * corner, above the top-right corner, inside top-left, inside top-right, below the bottom-left
 * corner, inside bottom-left. Falls back to the in-frame candidate with the least overlap.
 */
export function placeChip({ box, w, h, frameW, frameH, avoid }: Args): { x: number; y: number } {
  const [x1, y1, x2, y2] = box
  const candidates = [
    { x: x1, y: y1 - h },
    { x: x2 - w, y: y1 - h },
    { x: x1, y: y1 },
    { x: x2 - w, y: y1 },
    { x: x1, y: y2 },
    { x: x1, y: y2 - h },
  ]
  const inFrame = candidates.filter((c) => c.x >= 0 && c.y >= 0 && c.x + w <= frameW && c.y + h <= frameH)
  const covered = (c: { x: number; y: number }) => avoid.reduce((sum, r) => sum + overlap([c.x, c.y, c.x + w, c.y + h], r), 0)
  const free = inFrame.find((c) => covered(c) === 0)
  if (free) return free
  if (inFrame.length) return inFrame.reduce((best, c) => (covered(c) < covered(best) ? c : best))
  return { x: Math.min(Math.max(0, x1), Math.max(0, frameW - w)), y: Math.min(Math.max(0, y1), Math.max(0, frameH - h)) }
}

/** Map a rect in camera-area screen px to frame units, given the shown view letterboxed (contain) into it. */
export function screenRectToFrame(r: Rect, view: ViewRect, areaW: number, areaH: number): Rect {
  const [vx, vy, vw, vh] = view
  const s = Math.min(areaW / vw, areaH / vh)
  const ox = (areaW - vw * s) / 2
  const oy = (areaH - vh * s) / 2
  return [vx + (r[0] - ox) / s, vy + (r[1] - oy) / s, vx + (r[2] - ox) / s, vy + (r[3] - oy) / s]
}
