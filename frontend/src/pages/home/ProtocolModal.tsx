import type { Schedule } from '../../api/types'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { StageTable } from '../../components/StageTable'
import './ProtocolModal.css'

type Props = { schedule: Schedule | undefined; open: boolean; currentIndex?: number; onClose: () => void }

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
      <StageTable stages={schedule?.stages ?? []} currentIndex={currentIndex} />
    </Modal>
  )
}
