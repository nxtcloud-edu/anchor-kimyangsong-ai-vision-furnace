import { useQueryClient } from '@tanstack/react-query'
import { DEVICE_KEY, useDevice } from '../../../api/system'
import { Button } from '../../../components/Button'
import { toast } from '../../../components/toastStore'
import { InfoLayout } from '../InfoLayout'

/** 장치 정보 (ref 007): server-provided device table, IP copy and status refresh. */
export function DevicePage() {
  const qc = useQueryClient()
  const { data, isFetching } = useDevice()
  const copy = async () => {
    if (!data) return
    try {
      await navigator.clipboard.writeText(data.ip)
      toast('IP 주소를 복사했습니다', 'success')
    } catch {
      toast('IP 주소를 복사하지 못했습니다', 'error')
    }
  }
  return (
    <InfoLayout
      tall
      title={data?.model ?? 'AIVEX'}
      desc="포세린 퍼니스 장치 정보"
      badge="정상"
      rows={[
        { label: '제품 모델', value: data?.model ?? '' },
        { label: 'S/N', value: data?.serial ?? '' },
        { label: '시스템 버전', value: data?.system_version ?? '' },
        { label: 'CPU', value: data?.cpu ?? '' },
        { label: '메모리', value: data?.memory ?? '' },
        { label: '네트워크 IP', value: data?.ip ?? '' },
      ]}
      icon={<span className="info__glyph">i</span>}
      sideTitle="연결 정보"
      sideDesc="서비스 문의 시 장치 정보와 버전을 함께 알려주세요."
      actions={
        <>
          <Button variant="primary" disabled={!data} onClick={() => void copy()}>
            IP 주소 복사
          </Button>
          <Button
            disabled={isFetching}
            onClick={async () => {
              await qc.invalidateQueries({ queryKey: DEVICE_KEY })
              toast('상태를 새로고침했습니다', 'success')
            }}
          >
            상태 새로고침
          </Button>
        </>
      }
    />
  )
}
