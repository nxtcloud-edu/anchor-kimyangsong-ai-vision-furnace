import type { DetectedObject } from '../../../api/types'
import { placeChip, type Rect } from './chipPlacement'
import { CLASS_COLORS, SELECT_COLOR } from './colors'
import { objectColorKey, objectLabel } from './visionFormat'

type Props = {
  objects: DetectedObject[]
  /** Frame units per screen pixel, so strokes and labels keep a constant on-screen size. */
  px: number
  /** 양품·불량 mode: prosthesis boxes are tappable targets. */
  onSelect?: (id: number) => void
  selectedId?: number | null
  /** Frame size, so chips stay inside the image. */
  frameW: number
  frameH: number
  /** Control areas over the image (frame units); chips are placed clear of them. */
  avoid?: Rect[]
}

const HANGUL = /[ㄱ-힣]/

/** Rough text width for the label chip (Hangul ≈ 1em, digits/latin ≈ 0.6em). */
const textWidth = (s: string, fs: number) =>
  [...s].reduce((w, ch) => w + (HANGUL.test(ch) ? fs : ch === ' ' ? fs * 0.3 : fs * 0.6), 0)

/** Detection boxes with "단일 0.91"-style chips in the class colour (video 0:06–0:27). */
export function DetectionOverlay({ objects, px, onSelect, selectedId, frameW, frameH, avoid = [] }: Props) {
  const fs = 15 * px
  const chipH = 21 * px
  return (
    <g className="det-overlay">
      {objects.map((o) => {
        const [x1, y1, x2, y2] = o.bbox
        const selected = o.id === selectedId
        const color = selected ? SELECT_COLOR : CLASS_COLORS[objectColorKey(o)]
        const label = objectLabel(o)
        const chipW = textWidth(label, fs) + 8 * px
        const chip = placeChip({ box: o.bbox, w: chipW, h: chipH, frameW, frameH, avoid })
        const selectable = !!onSelect && o.kind !== 'hand'
        return (
          <g
            key={o.id}
            className={selectable ? 'det-box det-box--selectable' : 'det-box'}
            role={selectable ? 'button' : undefined}
            aria-label={selectable ? `#${o.id} ${label}` : undefined}
            aria-pressed={selectable ? selected : undefined}
            onClick={selectable ? () => onSelect(o.id) : undefined}
            opacity={selectedId != null && !selected ? 0.7 : 1}
          >
            <rect
              x={x1}
              y={y1}
              width={x2 - x1}
              height={y2 - y1}
              fill={selectable ? 'rgba(0,0,0,0.001)' : 'none'}
              stroke={color}
              strokeWidth={(selected ? 3.5 : 2.2) * px}
            />
            <rect x={chip.x} y={chip.y} width={chipW} height={chipH} fill={color} data-testid={`chip-${o.id}`} />
            <text x={chip.x + 4 * px} y={chip.y + chipH - 5 * px} fontSize={fs} fontWeight={800} fill="#0b1220">
              {label}
            </text>
          </g>
        )
      })}
    </g>
  )
}
