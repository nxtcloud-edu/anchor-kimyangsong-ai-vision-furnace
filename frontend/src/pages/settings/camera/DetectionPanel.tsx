import type { DetectionSummary, ModelInfo } from '../../../api/types'
import { CLASS_COLORS } from './colors'
import { ModelLine } from './ModelLine'
import { PanelRow } from './PanelRow'
import { VerdictCard } from './VerdictCard'
import { BUSY_CARD, COUNT_ROWS, ERROR_MESSAGE, IDLE_CARD, type Tone } from './visionFormat'

type Props = {
  summary: DetectionSummary | null
  model?: ModelInfo
  ms?: number
  busy?: boolean
  error?: string | null
}

const TONE: Record<DetectionSummary['status'], Tone> = { ok: 'ok', hand_alert: 'alarm', empty: 'warn' }

/** 객체 검출 panel: server title/message card + per-class counts (video 0:06–0:27). */
export function DetectionPanel({ summary, model, ms, busy, error }: Props) {
  const shown = error ? null : summary
  return (
    <div className="mode-panel">
      {error ? (
        <VerdictCard tone="alarm" title={error} message={ERROR_MESSAGE} />
      ) : shown ? (
        <VerdictCard tone={TONE[shown.status]} title={shown.title} message={shown.message} />
      ) : (
        <VerdictCard tone="busy" {...(busy ? BUSY_CARD : IDLE_CARD)} />
      )}
      <div className="mode-panel__rows">
        {COUNT_ROWS.map((r) => {
          const n = shown?.counts[r.key]
          return (
            <PanelRow key={r.key} label={r.label} dot={CLASS_COLORS[r.key]} dim={!n}>
              {n === undefined ? '–' : n}
            </PanelRow>
          )
        })}
      </div>
      <ModelLine model={model} ms={shown ? ms : undefined} />
    </div>
  )
}
