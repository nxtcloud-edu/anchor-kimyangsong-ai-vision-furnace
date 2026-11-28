import { useState, type CSSProperties } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { NumberStepper } from '../../components/NumberStepper'
import { Toggle } from '../../components/Toggle'

/**
 * Dev-only fixture (routed only when import.meta.env.DEV) that places shared components at the
 * coordinates they occupy in the reference screens, so the visual capture can compare them 1:1.
 */
const at = (left: number, top: number, width?: number): CSSProperties => ({ position: 'absolute', left, top: top - 80, width })

export function Gallery() {
  const { which } = useParams()
  const [v, setV] = useState(300)
  if (which === 'modal') {
    return (
      <Modal
        open
        title="스케줄 시작"
        actions={
          <>
            <Button>취소</Button>
            <Button variant="outline" style={{ minWidth: 218 }}>
              확인 (5)
            </Button>
          </>
        }
      >
        선택한 스케줄을 시작하시겠습니까?
      </Modal>
    )
  }
  return (
    <>
      <div style={at(547, 433, 608)}>
        <NumberStepper value={v} min={300} max={600} step={10} unit="°C" onChange={setV} />
      </div>
      <Button style={{ ...at(547, 570, 234), height: 78 }}>기본값</Button>
      <Button variant="primary" style={{ ...at(793, 570, 417), height: 78 }}>
        유휴온도 설정
      </Button>
      <div style={at(354, 297)}>
        <Toggle checked onChange={() => {}} />
      </div>
      <div style={at(582, 704)}>
        <Toggle checked={false} onChange={() => {}} />
      </div>
    </>
  )
}
