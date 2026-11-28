/** A view rectangle in frame pixels: [x, y, width, height]. */
export type ViewRect = [number, number, number, number]

/** Bounding rect of `points`, padded by `pad` × its larger side and clamped to the frame. */
export function roiView(points: [number, number][], width: number, height: number, pad = 0.08): ViewRect | null {
  if (points.length === 0) return null
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const m = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * pad
  const x1 = Math.max(0, Math.min(...xs) - m)
  const y1 = Math.max(0, Math.min(...ys) - m)
  const x2 = Math.min(width, Math.max(...xs) + m)
  const y2 = Math.min(height, Math.max(...ys) + m)
  return x2 > x1 && y2 > y1 ? [x1, y1, x2 - x1, y2 - y1] : null
}
