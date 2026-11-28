import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../../../api/errors'
import { NETWORKS_KEY, systemApi, useDevice, useNetworks, type Network } from '../../../api/system'
import { useSettings } from '../../../api/useSettings'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { Modal } from '../../../components/Modal'
import { Toggle } from '../../../components/Toggle'
import { toast } from '../../../components/toastStore'
import { SignalBars } from './SignalBars'
import './NetworkPage.css'

const WifiGlyph = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m7.5 12.5 8 6v-6l9 7" />
  </svg>
)

const describe = (n: Network) => [n.band, n.secured ? '보안 네트워크' : '공개 네트워크'].filter(Boolean).join(' · ')

/** 네트워크 설정 (ref 013): Wi-Fi toggle, current connection, list of simulated networks. */
export function NetworkPage() {
  const qc = useQueryClient()
  const { data: settings, save } = useSettings()
  const { data: device } = useDevice()
  const { data: networks = [] } = useNetworks()
  const [target, setTarget] = useState<Network | null>(null)
  const [password, setPassword] = useState('')
  const wifi = settings?.wifi_enabled ?? true
  const current = networks.find((n) => n.connected)

  const run = async (fn: () => Promise<Network[]>, okMsg?: string): Promise<boolean> => {
    try {
      qc.setQueryData(NETWORKS_KEY, await fn())
      if (okMsg) toast(okMsg, 'success')
      return true
    } catch (e) {
      toast(errorMessage(e), 'error')
      return false
    }
  }
  const connect = async (ssid: string, pw?: string) => {
    if (await run(() => systemApi.connect(ssid, pw), `${ssid}에 연결했습니다`)) {
      setTarget(null)
      setPassword('')
    }
  }
  const pick = (n: Network) => {
    if (!wifi || n.connected) return
    if (n.secured) {
      setPassword('')
      setTarget(n)
    } else void connect(n.ssid)
  }

  return (
    <Card variant="panel" className="net">
      <Card className="net__left">
        <div className="net__row">
          <div>
            <h2 className="net__h">Wi-Fi</h2>
            <p className="net__sub">무선 네트워크 사용</p>
          </div>
          <Toggle label="Wi-Fi" checked={wifi} onChange={(v) => void save({ wifi_enabled: v })} />
        </div>
        <div className="net__current">
          <span className="net__ring">
            <WifiGlyph />
          </span>
          <div>
            <p className="net__cap">현재 연결</p>
            <p className="net__ssid">{wifi && current ? current.ssid : '연결 안 됨'}</p>
            {wifi && current && <span className="net__ok">연결됨</span>}
          </div>
        </div>
        <dl className="net__info">
          <div>
            <dt>장치 IP</dt>
            <dd>{wifi && current ? (device?.ip ?? '–') : '–'}</dd>
          </div>
          <div>
            <dt>검색 상태</dt>
            <dd>방금 업데이트</dd>
          </div>
        </dl>
        <div className="net__btns">
          <Button variant="primary" disabled={!wifi} onClick={() => void run(systemApi.rescan, '네트워크를 다시 검색했습니다')}>
            네트워크 다시 검색
          </Button>
          <Button disabled={!wifi || !current} onClick={() => void run(systemApi.disconnect, '연결을 해제했습니다')}>
            연결 해제
          </Button>
        </div>
      </Card>
      <Card className="net__right">
        <div className="net__row net__row--top">
          <div>
            <h2 className="net__h">사용 가능한 네트워크</h2>
            <p className="net__sub">네트워크를 선택하면 비밀번호 입력창이 열립니다.</p>
          </div>
          <span className={wifi ? 'net__state' : 'net__state net__state--off'}>{wifi ? 'Wi-Fi 켜짐' : 'Wi-Fi 꺼짐'}</span>
        </div>
        <div className={wifi ? 'net__grid' : 'net__grid net__grid--off'}>
          {networks.map((n) => (
            <button key={n.ssid} type="button" className={n.connected ? 'net__item net__item--on' : 'net__item'} disabled={!wifi} onClick={() => pick(n)}>
              <SignalBars signal={n.signal} />
              <span className="net__meta">
                <b>{n.ssid}</b>
                <small>{describe(n)}</small>
              </span>
              <span className="net__pct">{n.signal}%</span>
            </button>
          ))}
        </div>
      </Card>
      <Modal
        open={target !== null}
        icon="info"
        title={target ? `${target.ssid} 연결` : ''}
        width={560}
        onClose={() => setTarget(null)}
        actions={
          <>
            <Button onClick={() => setTarget(null)}>취소</Button>
            <Button variant="primary" disabled={password === ''} onClick={() => target && void connect(target.ssid, password)}>
              연결
            </Button>
          </>
        }
      >
        <input
          className="net__pw"
          type="password"
          aria-label="비밀번호"
          placeholder="비밀번호"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Modal>
    </Card>
  )
}
