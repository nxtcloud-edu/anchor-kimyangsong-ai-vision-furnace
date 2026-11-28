export const STAGE_W = 1280
export const STAGE_H = 800

const round = (v: number) => Math.round(v * 1000) / 1000

/** Fit the fixed 1280×800 stage into a w×h window, keeping aspect ratio and centring it. */
export function stageScale(w: number, h: number): { scale: number; offsetX: number; offsetY: number } {
  const scale = Math.min(w / STAGE_W, h / STAGE_H)
  return {
    scale: round(scale),
    offsetX: round((w - STAGE_W * scale) / 2),
    offsetY: round((h - STAGE_H * scale) / 2),
  }
}
