import type { Stage } from '../../api/types'
import { DASH, formatRate, formatTemp, stageLabel } from '../../domain/format'
import { formatHMS } from '../../domain/profile'
import './StageTable.css'

type Props = { stages: Stage[]; currentIndex?: number }

const holdText = (s: Stage) => (s.kind === 'open' ? DASH : formatHMS(s.hold_min * 60))

/** Stage table (ref 019): 항목명 / 온도 / 속도 / 유지시간; the current stage row is highlighted. */
export function StageTable({ stages, currentIndex = -1 }: Props) {
  return (
    <table className="protocol">
      <thead>
        <tr>
          <th>항목명</th>
          <th>온도</th>
          <th>속도</th>
          <th>유지시간</th>
        </tr>
      </thead>
      <tbody>
        {stages.map((s, i) => (
          <tr key={i} className={i === currentIndex ? 'protocol__current' : undefined}>
            <td>{stageLabel(s.name)}</td>
            <td>{formatTemp(s.target_c)}</td>
            <td>{formatRate(s.kind === 'dry' || s.kind === 'open' ? null : s.rate_c_per_min)}</td>
            <td>{holdText(s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
