import { api } from '../../../api/client'
import { errorMessage } from '../../../api/errors'
import { toast } from '../../../components/toastStore'
import { useLive } from '../../../store/live'
import { ProcessCard } from '../ProcessCard'

/** 가마청소 (ref 001): target 600°C, elapsed seconds from the live furnace state. */
export function CleaningPage() {
  const furnace = useLive((s) => s.furnace)
  const status = furnace?.status
  const cleaning = status === 'cleaning'
  const start = async () => {
    try {
      await api.post('/furnace/cleaning/start')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }
  return (
    <ProcessCard
      title="청소 사이클"
      desc="챔버 내부를 비우고 도어를 닫은 뒤 시작하세요."
      badge={cleaning ? '진행 중' : '준비'}
      metrics={[
        { label: '목표 온도', value: '600', unit: '°C' },
        { label: '경과 시간', value: String(cleaning ? Math.floor(furnace?.elapsed_s ?? 0) : 0), unit: 'SEC' },
      ]}
      actionLabel="가마청소 시작"
      onAction={() => void start()}
      disabled={status !== undefined && status !== 'idle' && status !== 'stopped' && status !== 'done'}
    />
  )
}
