import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import './PickerModal.css'

type Option = { key: string; label: string }

type Props = {
  open: boolean
  title: string
  options: Option[]
  selectedKey?: string
  onPick: (key: string) => void
  onClose: () => void
}

/** Simple list dialog for 스케줄 선택 / 폴더 선택. */
export function PickerModal({ open, title, options, selectedKey, onPick, onClose }: Props) {
  return (
    <Modal open={open} icon="info" title={title} width={560} onClose={onClose} actions={<Button onClick={onClose}>닫기</Button>}>
      <div className="picker">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            className="picker__item"
            aria-pressed={o.key === selectedKey}
            onClick={() => onPick(o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Modal>
  )
}
