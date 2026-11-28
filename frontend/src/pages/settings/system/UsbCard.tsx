import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import { errorMessage } from '../../../api/errors'
import { SCHEDULES_KEY } from '../../../api/schedules'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { toast } from '../../../components/toastStore'

const UsbIcon = () => (
  <svg width="52" height="76" viewBox="0 0 52 76" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden>
    <rect x="2" y="2" width="48" height="72" rx="5" />
    <path d="M14 30V18h24v12" />
  </svg>
)

const AlertIcon = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
    <circle cx="15" cy="15" r="13" />
    <path d="M15 8v9" strokeLinecap="round" strokeWidth="3" />
    <circle cx="15" cy="22" r="1.6" fill="currentColor" stroke="none" />
  </svg>
)

/** Right card of ref 016: import a schedule from USB (simulated by the server). */
export function UsbCard() {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await api.post('/system/usb-import')
      await qc.invalidateQueries({ queryKey: SCHEDULES_KEY })
      toast('USB 스케줄을 가져왔습니다', 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="sys__usb">
      <h2 className="sys__h">USB 스케줄</h2>
      <div className="sys__usbmid">
        <div className="sys__usbicon">
          <UsbIcon />
        </div>
        <div className="sys__usbtext">
          <h3>USB 스케줄 가져오기</h3>
          <span className="sys__usbbadge">USB 연결 대기</span>
          <p>USB 저장장치의 스케줄을 장비로 가져옵니다.</p>
        </div>
      </div>
      <Button variant="primary" size="lg" className="sys__usbbtn" disabled={busy} onClick={() => void run()}>
        USB 스케줄 가져오기
      </Button>
      <p className="sys__warn">
        <AlertIcon />
        가져오는 중에는 USB를 제거하지 마세요.
      </p>
    </Card>
  )
}
