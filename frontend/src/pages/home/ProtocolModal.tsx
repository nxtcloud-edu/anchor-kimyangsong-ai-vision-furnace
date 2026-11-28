import type { Schedule, Stage } from '../../api/types'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { DASH, formatRate, formatTemp, stageLabel } from '../../domain/format'
import { formatHMS } from '../../domain/profile'
import './ProtocolModal.css'

type Props = { schedule: Schedule | undefined; open: boolean; currentIndex?: number; onClose: () => void }

const holdText = (s: Stage) => (s.kind === 'open' ? DASH : formatHMS(s.hold_min * 60))

/** "프로토콜 전체 단계" (ref 019): every stage with temperature, rate and hold; current stage highlighted. */
export function ProtocolModal({ schedule, open, currentIndex = 0, onClose }: Props) {
  return (
    <Modal
      open={open}
      icon="info"
      title="프로토콜 전체 단계"
      className="protocol-modal"
      onClose={onClose}
      actions={
        <Button variant="primary" onClick={onClose}>
          확인
        </Button>
      }
    >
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
          {schedule?.stages.map((s, i) => (
            <tr key={i} className={i === currentIndex ? 'protocol__current' : undefined}>
              <td>{stageLabel(s.name)}</td>
              <td>{formatTemp(s.target_c)}</td>
              <td>{formatRate(s.kind === 'dry' || s.kind === 'open' ? null : s.rate_c_per_min)}</td>
              <td>{holdText(s)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  )
}
