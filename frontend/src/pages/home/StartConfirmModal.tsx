import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import './StartConfirmModal.css'

type Props = { open: boolean; seconds?: number; onConfirm: () => void; onCancel: () => void }

/** "스케줄 시작" confirmation (ref 018). 확인 counts down and confirms by itself at 0. */
export function StartConfirmModal({ open, seconds = 5, onConfirm, onCancel }: Props) {
  if (!open) return null
  return <CountdownDialog seconds={seconds} onConfirm={onConfirm} onCancel={onCancel} />
}

function CountdownDialog({ seconds, onConfirm, onCancel }: Required<Omit<Props, 'open'>>) {
  const [left, setLeft] = useState(seconds)
  const fired = useRef(false)

  const confirm = () => {
    if (fired.current) return
    fired.current = true
    onConfirm()
  }

  useEffect(() => {
    const id = setInterval(() => setLeft((n) => n - 1), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (left <= 0) confirm()
  })

  return (
    <Modal
      open
      title="스케줄 시작"
      onClose={onCancel}
      actions={
        <>
          <Button onClick={onCancel}>취소</Button>
          <Button variant="outline" className="start-confirm__ok" onClick={confirm}>
            확인 ({Math.max(0, left)})
          </Button>
        </>
      }
    >
      선택한 스케줄을 시작하시겠습니까?
    </Modal>
  )
}
