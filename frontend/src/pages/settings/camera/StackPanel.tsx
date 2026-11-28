import type { ModelInfo, StackJudgement } from '../../../api/types'
import { ModelLine } from './ModelLine'
import { PanelRow } from './PanelRow'
import { VerdictCard } from './VerdictCard'
import {
  BUSY_CARD,
  CRUCIBLE_TEXT,
  ERROR_MESSAGE,
  IDLE_CARD,
  formatHeight,
  formatLineDelta,
  formatSeat,
  STACK_STATUS_TEXT,
  STACK_TONE,
} from './visionFormat'

type Props = {
  judgement: StackJudgement | null
  model?: ModelInfo
  ms?: number
  busy?: boolean
  error?: string | null
}

/** 적층 높이 panel: status card + CRUCIBLE / 상태 / 위치 / 단 수 / 위험선 / 높이 rows (video 0:45–1:21). */
export function StackPanel({ judgement, model, ms, busy, error }: Props) {
  const j = error ? null : judgement
  const crucible = j ? CRUCIBLE_TEXT[j.status] : null
  return (
    <div className="mode-panel">
      {error ? (
        <VerdictCard tone="alarm" title={error} message={ERROR_MESSAGE} />
      ) : j ? (
        <VerdictCard tone={STACK_TONE[j.status]} title={j.title} message={j.message} />
      ) : (
        <VerdictCard tone="busy" {...(busy ? BUSY_CARD : IDLE_CARD)} />
      )}
      <div className="mode-panel__rows">
        <PanelRow label="CRUCIBLE">
          {crucible ? (
            <>
              <span className={`flag--${crucible.tone}`}>{crucible.flag}</span> · {crucible.value}
            </>
          ) : (
            '--'
          )}
        </PanelRow>
        <PanelRow label="상태">{j ? STACK_STATUS_TEXT[j.status] : '--'}</PanelRow>
        <PanelRow label="위치">{j ? formatSeat(j.seat_offset, j.status) : '--'}</PanelRow>
        <PanelRow label="도가니 단 수">{j && j.tiers > 0 ? j.tiers : '--'}</PanelRow>
        <PanelRow label="위험선" tone={j?.status === 'too_tall' ? 'alarm' : undefined}>
          {j && j.over_px != null ? formatLineDelta(j.over_px, j.over_mm) : '--'}
        </PanelRow>
        <PanelRow label="높이 (참고)" tone="muted">
          {formatHeight(j?.height_mm ?? null)}
        </PanelRow>
      </div>
      <ModelLine model={model} ms={j ? ms : undefined} />
    </div>
  )
}
