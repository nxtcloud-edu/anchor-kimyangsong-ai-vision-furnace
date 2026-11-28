import type { ContentPreset } from '../../../api/types'
import { Button } from '../../../components/Button'
import { Modal } from '../../../components/Modal'
import { formatTemp } from '../../../domain/format'
import { formatHM, maxTemp, totalMinutes } from '../../../domain/stages'
import { StageTable } from '../../../components/StageTable'
import './PresetDetailModal.css'

type Props = { preset: ContentPreset | null; onClose: () => void; onDownload: (p: ContentPreset) => void }

/** 상세보기: the preset's stage table (same table as ref 019) with 다운로드. */
export function PresetDetailModal({ preset, onClose, onDownload }: Props) {
  if (!preset) return null
  return (
    <Modal
      open
      icon="info"
      title={preset.product}
      className="preset-modal"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button
            variant="primary"
            onClick={() => {
              onDownload(preset)
              onClose()
            }}
          >
            ↓ 다운로드
          </Button>
        </>
      }
    >
      <p className="preset-modal__meta">
        {preset.brand} · {preset.label} · 최고 {formatTemp(maxTemp(preset.stages))} · 총 {formatHM(totalMinutes(preset.stages))}
      </p>
      <StageTable stages={preset.stages} />
    </Modal>
  )
}
