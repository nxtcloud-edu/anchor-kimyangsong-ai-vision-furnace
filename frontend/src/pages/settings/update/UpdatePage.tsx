import { useState } from 'react'
import { errorMessage } from '../../../api/errors'
import { systemApi, useDevice } from '../../../api/system'
import { SETTINGS_KEY } from '../../../api/useSettings'
import { Button } from '../../../components/Button'
import { Modal } from '../../../components/Modal'
import { toast } from '../../../components/toastStore'
import { useQueryClient } from '@tanstack/react-query'
import { InfoLayout } from '../InfoLayout'

const UpIcon = () => (
  <svg width="44" height="52" viewBox="0 0 44 52" fill="none" stroke="currentColor" strokeWidth="4.5" aria-hidden>
    <path d="M22 40V6M9 18 22 5l13 13M8 47h28" strokeLinejoin="miter" />
  </svg>
)

/** 소프트웨어 업데이트 (ref 009): version table, simulated online check, confirmed reset. */
export function UpdatePage() {
  const qc = useQueryClient()
  const { data } = useDevice()
  const [confirmReset, setConfirmReset] = useState(false)
  const v = data?.versions
  const check = async () => {
    try {
      const r = await systemApi.checkUpdate()
      toast(r.message, r.latest ? 'success' : 'info')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }
  const reset = async () => {
    setConfirmReset(false)
    try {
      await systemApi.reset()
      await qc.invalidateQueries({ queryKey: SETTINGS_KEY })
      toast('소프트웨어를 초기화했습니다', 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }
  return (
    <>
      <InfoLayout
        title="현재 시스템 버전"
        desc="장치에 설치된 소프트웨어 정보입니다."
        badge="최신 상태"
        rows={[
          { label: '제품 모델', value: data?.model ?? '' },
          { label: '하드웨어', value: v?.hardware ?? '' },
          { label: '통합 소프트웨어', value: v?.software ?? '' },
          { label: '펌웨어', value: v?.firmware ?? '' },
          { label: '운영체제', value: v?.os ?? '' },
        ]}
        icon={<UpIcon />}
        sideTitle="시스템 관리"
        sideDesc="업데이트 중에는 전원을 끄지 마세요."
        actions={
          <>
            <Button variant="primary" onClick={() => void check()}>
              온라인 업데이트 확인
            </Button>
            <Button onClick={() => setConfirmReset(true)}>소프트웨어 초기화</Button>
          </>
        }
      />
      <Modal
        open={confirmReset}
        title="소프트웨어를 초기화할까요?"
        onClose={() => setConfirmReset(false)}
        actions={
          <>
            <Button onClick={() => setConfirmReset(false)}>취소</Button>
            <Button variant="danger" onClick={() => void reset()}>
              초기화
            </Button>
          </>
        }
      >
        설정이 기본값으로 돌아가고 진행 중인 작업은 중지됩니다.
      </Modal>
    </>
  )
}
