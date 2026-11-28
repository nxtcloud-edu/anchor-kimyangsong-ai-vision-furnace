import type { BBox, ModelInfo, QualityVerdict } from '../../../api/types'
import { ModelLine } from './ModelLine'
import { VerdictCard } from './VerdictCard'
import { BUSY_CARD, ERROR_MESSAGE, frameUrl } from './visionFormat'
import './QualityView.css'

/** The ROI to magnify: the target's box in the source frame, plus defect boxes in ROI pixels. */
export type QualityCrop = {
  frameId: string
  frameWidth: number
  frameHeight: number
  bbox: BBox
  defects: BBox[]
}

type Props = {
  verdict: QualityVerdict | null
  crop: QualityCrop | null
  model?: ModelInfo
  ms?: number
  busy?: boolean
  error?: string | null
}

// ② box size on the fixed 1280×800 stage (see QualityView.css).
const ZOOM_W = 322
const ZOOM_H = 192

/** ② ROI crop zoomed with CSS background-size/position (the server crops the same clamped box). */
function CropZoom({ crop, tone }: { crop: QualityCrop; tone: string }) {
  const [x1, y1, x2, y2] = crop.bbox
  const ox = Math.max(0, Math.floor(x1))
  const oy = Math.max(0, Math.floor(y1))
  const bw = Math.min(crop.frameWidth, Math.ceil(x2)) - ox
  const bh = Math.min(crop.frameHeight, Math.ceil(y2)) - oy
  const s = Math.min(ZOOM_W / bw, ZOOM_H / bh)
  return (
    <div
      className={`qzoom__img qzoom__img--${tone}`}
      data-testid="crop-zoom"
      style={{
        width: bw * s,
        height: bh * s,
        backgroundImage: `url("${frameUrl(crop.frameId)}")`,
        backgroundSize: `${crop.frameWidth * s}px ${crop.frameHeight * s}px`,
        backgroundPosition: `${-ox * s}px ${-oy * s}px`,
      }}
    >
      {crop.defects.map(([dx1, dy1, dx2, dy2], i) => (
        <span
          key={i}
          className="qzoom__defect"
          data-testid="defect-box"
          style={{ left: dx1 * s, top: dy1 * s, width: (dx2 - dx1) * s, height: (dy2 - dy1) * s }}
        />
      ))}
    </div>
  )
}

/** 양품·불량 panel: ② ROI crop zoom + ③ verdict card with the server's reasons (video 0:27–0:45). */
export function QualityView({ verdict, crop, model, ms, busy, error }: Props) {
  const v = error ? null : verdict
  const tone = v ? (v.verdict === 'defect' ? 'alarm' : 'ok') : 'busy'
  return (
    <div className="mode-panel quality">
      <p className="quality__step">② ROI 크롭 확대</p>
      <div className="qzoom">
        {crop ? <CropZoom crop={crop} tone={tone} /> : <span className="qzoom__hint">판정할 보철물을 누르세요</span>}
      </div>
      {error ? (
        <VerdictCard tone="alarm" title={error} message={ERROR_MESSAGE} className="quality__card" />
      ) : v ? (
        <VerdictCard
          tone={tone === 'alarm' ? 'alarm' : 'ok'}
          className="quality__card"
          title={
            <>
              <span className="quality__num">③</span> <span>{v.title}</span>
            </>
          }
        >
          <ul className="quality__reasons">
            {v.reasons.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>
        </VerdictCard>
      ) : (
        <VerdictCard
          tone="busy"
          className="quality__card"
          {...(busy ? BUSY_CARD : { title: '③ 판정 대기', message: '① 화면에서 보철물 박스를 누르면 판정합니다' })}
        />
      )}
      <ModelLine model={model} ms={v ? ms : undefined} />
    </div>
  )
}
