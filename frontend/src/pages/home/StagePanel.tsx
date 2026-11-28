import { useState } from 'react'
import type { Schedule, Stage } from '../../api/types'
import { ArrowDownIcon, ArrowUpIcon } from '../../components/icons'
import { DASH, formatRate, formatTemp, stageLabel } from '../../domain/format'
import { formatHMS } from '../../domain/profile'
import { ProtocolModal } from './ProtocolModal'
import './StagePanel.css'

type Props = { schedule: Schedule | undefined; index: number }

function StageIcon({ stage, next = false }: { stage: Stage; next?: boolean }) {
  const kind = stage.kind === 'open' ? 'cool' : stage.kind
  return (
    <span className={`stage-icon stage-icon--${kind}${next ? ' stage-icon--next' : ''}`} aria-hidden="true">
      {kind === 'dry' && <span className="stage-icon__diamond" />}
      {kind === 'heat' && <ArrowUpIcon size={20} strokeWidth={3.4} />}
      {kind === 'cool' && <ArrowDownIcon size={20} strokeWidth={3.4} />}
    </span>
  )
}

/** Current stage card (target / rate / hold), next stage and the 전체 단계 table (ref 020/021 bottom). */
export function StagePanel({ schedule, index }: Props) {
  const [open, setOpen] = useState(false)
  const stage = schedule?.stages[index]
  const next = schedule?.stages[index + 1]
  const rate = stage && (stage.kind === 'heat' || stage.kind === 'cool') ? stage.rate_c_per_min : null

  return (
    <>
      <div className="stage-card">
        <div className="stage-card__cell stage-card__current">
          <span className="stage-card__caption">현재 단계</span>
          {stage && (
            <span className={`stage-card__name stage-card__name--${stage.kind}`}>
              <StageIcon stage={stage} />
              {stageLabel(stage.name)}
            </span>
          )}
        </div>
        <div className="stage-card__cell">
          <span className="stage-card__value">{formatTemp(stage?.target_c)}</span>
          <span className="stage-card__label">목표 온도</span>
        </div>
        <div className="stage-card__cell">
          <span className="stage-card__value">{formatRate(rate)}</span>
          <span className="stage-card__label">속도</span>
        </div>
        <div className="stage-card__cell">
          <span className="stage-card__value">
            {stage && stage.kind !== 'open' ? formatHMS(stage.hold_min * 60) : DASH}
          </span>
          <span className="stage-card__label">유지시간</span>
        </div>
      </div>
      <div className="stage-next">
        <span className="stage-next__caption">다음</span>
        {next ? (
          <>
            <StageIcon stage={next} next />
            <span className="stage-next__name">{stageLabel(next.name)}</span>
          </>
        ) : (
          <span className="stage-next__name">{DASH}</span>
        )}
      </div>
      <button type="button" className="stage-all" onClick={() => setOpen(true)} disabled={!schedule}>
        전체 단계
      </button>
      <ProtocolModal schedule={schedule} open={open} currentIndex={index} onClose={() => setOpen(false)} />
    </>
  )
}
