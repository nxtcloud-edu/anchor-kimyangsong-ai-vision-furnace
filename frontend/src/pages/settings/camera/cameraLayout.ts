import type { Rect } from './chipPlacement'

/** Camera area inner size on the fixed 1280×800 stage (CameraPage.css). */
export const VIEW_W = 810
export const VIEW_H = 488

const PAD = 3
const pad = ([x1, y1, x2, y2]: Rect): Rect => [x1 - PAD, y1 - PAD, x2 + PAD, y2 + PAD]

/**
 * In-frame controls drawn over the camera image (camera-area px, from CameraPage.css / ModeTabs.css).
 * Overlay label chips are placed to avoid these.
 */
export const CONTROL_RECTS: Rect[] = [
  [16, 16, 202, 80], // ROI / 전체
  [16, 90, 396, 150], // mode tabs
  [612, 16, 793, 80], // AI 표시
  [690, 122, 794, 394], // lift column
  [562, 428, 792, 471], // bottom-right mode label
  [18, 440, 90, 460], // CAM 01
].map((r) => pad(r as Rect))
