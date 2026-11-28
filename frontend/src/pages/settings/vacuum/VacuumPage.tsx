import { api } from '../../../api/client'
import { errorMessage } from '../../../api/errors'
import { toast } from '../../../components/toastStore'
import { useLive } from '../../../store/live'
import { isFurnaceBusy } from '../furnaceBusy'
import { ProcessCard } from '../ProcessCard'

/** 진공 테스트 (ref 003): live vacuum % and elapsed seconds while the test runs. */
export function VacuumPage() {
  const furnace = useLive((s) => s.furnace)
  const status = furnace?.status
  const testing = status === 'vacuum_test'
  const start = async () => {
    try {
      await api.post('/furnace/vacuum/start')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }
  return (
    <ProcessCard
      title="진공 성능 점검"
      desc="챔버를 닫고 테스트를 시작하세요."
      badge={testing ? '측정 중' : '대기'}
      metrics={[
        { label: '현재 진공도', value: String(testing ? Math.round(furnace?.vacuum_pct ?? 0) : 0), unit: '%' },
        { label: '경과 시간', value: String(testing ? Math.floor(furnace?.elapsed_s ?? 0) : 0), unit: 'SEC' },
      ]}
      actionLabel="진공 테스트 시작"
      onAction={() => void start()}
      disabled={isFurnaceBusy(status)}
    />
  )
}
