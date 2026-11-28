import { Button } from '../../../components/Button'
import './CameraStatusCard.css'

type Props = {
  resolution: string
  measuring: boolean
  recording: boolean
  onScreenshot: () => void
  onToggleRecording: () => void
  onReconnect: () => void
}

/** 014 right card: 카메라 상태 (장치 / 해상도 / 상태) + 스크린샷 · 녹화 · 카메라 다시 연결. */
export function CameraStatusCard({ resolution, measuring, recording, onScreenshot, onToggleRecording, onReconnect }: Props) {
  return (
    <div className="cam-status">
      <h2 className="cam-status__title">카메라 상태</h2>
      <p className="cam-status__sub">챔버가 닫힌 상태에서 영상을 확인하세요.</p>
      <dl className="cam-status__rows">
        <div className="cam-status__row">
          <dt>장치</dt>
          <dd>CAM 01</dd>
        </div>
        <div className="cam-status__row">
          <dt>해상도</dt>
          <dd>{resolution}</dd>
        </div>
        <div className="cam-status__row">
          <dt>상태</dt>
          <dd>{measuring ? '측정 중' : '대기 중'}</dd>
        </div>
      </dl>
      <div className="cam-status__pair">
        <Button className="cam-status__btn" onClick={onScreenshot}>
          스크린샷
        </Button>
        <Button className="cam-status__btn" onClick={onToggleRecording} aria-pressed={recording}>
          <span className={`cam-status__rec${recording ? ' cam-status__rec--on' : ''}`} aria-hidden="true" />
          {recording ? '녹화 중' : '녹화'}
        </Button>
      </div>
      <Button variant="primary" className="cam-status__reconnect" onClick={onReconnect}>
        카메라 다시 연결
      </Button>
    </div>
  )
}
