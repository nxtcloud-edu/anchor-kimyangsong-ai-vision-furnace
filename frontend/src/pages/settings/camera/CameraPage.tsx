import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { errorMessage } from '../../../api/errors'
import type { Mode, ModelsInfo, StackCalib, VisionEvent } from '../../../api/types'
import { Button } from '../../../components/Button'
import { toast } from '../../../components/Toast'
import { Toggle } from '../../../components/Toggle'
import { useLive } from '../../../store/live'
import { LiftControls } from '../../home/LiftControls'
import { CONTROL_RECTS, VIEW_H, VIEW_W } from './cameraLayout'
import { CameraStatusCard } from './CameraStatusCard'
import { screenRectToFrame } from './chipPlacement'
import { DetectionOverlay } from './DetectionOverlay'
import { DetectionPanel } from './DetectionPanel'
import { FrameView } from './FrameView'
import { ModeTabs } from './ModeTabs'
import { QualityView, type QualityCrop } from './QualityView'
import { roiView, type ViewRect } from './roi'
import { StackOverlay } from './StackOverlay'
import { StackPanel } from './StackPanel'
import { useVisionRunner } from './useVisionRunner'
import { detectionOf, qualityOf, stackOf } from './visionEvent'
import { frameUrl, stackCaption } from './visionFormat'
import './CameraPage.css'

const DEFAULT_RESOLUTION = '1280 × 720'

const MODEL_KEY: Record<Mode, keyof ModelsInfo> = { detection: 'detector', quality: 'quality', stack_height: 'stack_height' }

/** /settings/camera — 014 camera shell with the AI-vision modes from the client demo video. */
export function CameraPage() {
  const [aiOn, setAiOn] = useState(false)
  const [mode, setMode] = useState<Mode>('stack_height')
  const [panelOpen, setPanelOpen] = useState(true)
  const [continuous, setContinuous] = useState<Record<Mode, boolean>>({ detection: false, quality: false, stack_height: true })
  const [selectedId, setSelectedId] = useState<number | undefined>(undefined)
  const [zoom, setZoom] = useState(false)
  const [recording, setRecording] = useState(false)
  const vision = useLive((s) => s.vision)

  const calib = useQuery({ queryKey: ['vision', 'calib'], queryFn: () => api.get<StackCalib>('/vision/calib'), staleTime: Infinity })
  const models = useQuery({ queryKey: ['vision', 'models'], queryFn: () => api.get<ModelsInfo>('/vision/models'), staleTime: Infinity })

  // Seed the live store with the server's last result per mode.
  useEffect(() => {
    api
      .get<Record<string, VisionEvent>>('/vision/latest')
      .then((latest) => useLive.setState((s) => ({ vision: { ...s.vision, ...latest } })))
      .catch(() => {})
  }, [])

  const det = useVisionRunner('detection', {
    continuous: mode === 'detection' && continuous.detection,
    enabled: aiOn && (mode === 'detection' || mode === 'quality'),
  })
  const quality = useVisionRunner('quality', {
    continuous: continuous.quality,
    targetId: selectedId,
    enabled: aiOn && mode === 'quality',
  })
  const stack = useVisionRunner('stack_height', { continuous: continuous.stack_height, enabled: aiOn && mode === 'stack_height' })
  const runner = { detection: det, quality, stack_height: stack }[mode]

  // A demo scenario switch (the store already dropped old results): forget the target, run the shown mode again.
  const scenarioSeq = useLive((s) => s.scenarioSeq)
  const seenScenario = useRef(scenarioSeq)
  const rerunDetection = det.rerun
  const rerunStack = stack.rerun
  useEffect(() => {
    if (seenScenario.current === scenarioSeq) return
    seenScenario.current = scenarioSeq
    setSelectedId(undefined)
    if (!aiOn) return
    if (mode === 'stack_height') rerunStack()
    else rerunDetection()
  }, [scenarioSeq, aiOn, mode, rerunDetection, rerunStack])

  // The hand watch flipped the alarm: refresh boxes and counts so the panel never contradicts the banner.
  const handAlert = useLive((s) => s.handAlert)
  const seenHand = useRef(handAlert)
  useEffect(() => {
    if (seenHand.current === handAlert) return
    seenHand.current = handAlert
    if (aiOn && (mode === 'detection' || mode === 'quality')) rerunDetection()
  }, [handAlert, aiOn, mode, rerunDetection])

  const detView = detectionOf(vision.detection)
  const stackView = stackOf(vision.stack_height)
  const qualityView = qualityOf(quality.event)

  // Quality crops the server's latest detection; if that moved on, pick it up so ids match the boxes.
  const qualityFrame = quality.event?.frame_id
  const detFrame = vision.detection?.frame_id
  useEffect(() => {
    if (!qualityFrame || !detFrame || qualityFrame === detFrame) return
    api
      .get<Record<string, VisionEvent>>('/vision/latest')
      .then((latest) => latest.detection && useLive.setState((s) => ({ vision: { ...s.vision, detection: latest.detection } })))
      .catch(() => {})
  }, [qualityFrame, detFrame])

  // What the camera area shows.
  const frame = mode === 'stack_height' ? stackView?.result.frame : detView?.result.frame
  const frameId = mode === 'stack_height' ? (vision.stack_height?.frame_id ?? null) : (vision.detection?.frame_id ?? null)

  let roi: ViewRect | null = null
  if (zoom && frame) {
    if (mode === 'stack_height' && stackView) {
      const points = [...stackView.result.output.crucibles.flatMap((c) => c.polygon), ...(calib.data?.danger_line ?? [])]
      roi = roiView(points, frame.width, frame.height)
    } else if (detView) {
      const boxes = detView.result.output.objects.filter((o) => o.kind !== 'hand')
      roi = roiView(boxes.flatMap((o) => [[o.bbox[0], o.bbox[1]] as [number, number], [o.bbox[2], o.bbox[3]] as [number, number]]), frame.width, frame.height)
    }
  }
  const px = frame ? 1 / Math.min(VIEW_W / (roi?.[2] ?? frame.width), VIEW_H / (roi?.[3] ?? frame.height)) : 1
  const shownView: ViewRect | null = frame ? (roi ?? [0, 0, frame.width, frame.height]) : null
  const avoid = shownView ? CONTROL_RECTS.map((r) => screenRectToFrame(r, shownView, VIEW_W, VIEW_H)) : []

  const target = selectedId == null ? undefined : detView?.result.output.objects.find((o) => o.id === selectedId)
  const crop: QualityCrop | null =
    target && detView && vision.detection
      ? {
          frameId: quality.event?.frame_id || vision.detection.frame_id,
          frameWidth: detView.result.frame.width,
          frameHeight: detView.result.frame.height,
          bbox: target.bbox,
          defects: (qualityView?.result.output.defects ?? []).flatMap((d) => (d.bbox ? [d.bbox] : [])),
        }
      : null

  const shownEvent = mode === 'stack_height' ? stackView?.result : mode === 'quality' ? qualityView?.result : detView?.result
  const model = shownEvent?.model ?? models.data?.[MODEL_KEY[mode]]
  const ms = shownEvent?.inference_ms
  const error = (mode === 'quality' && selectedId == null ? det.event?.error : runner.event?.error) ?? null

  const selectMode = (m: Mode) => {
    // Entering or leaving 양품·불량 drops the target, so re-entry never crops a stale box.
    if (m !== mode) setSelectedId(undefined)
    setMode(m)
    setAiOn(true) // tapping a mode button turns AI 표시 on (the first entry still shows the 014 shell)
    setPanelOpen(true)
  }
  const toggleAi = (on: boolean) => {
    setAiOn(on)
    if (on) setPanelOpen(true)
  }
  const rerun = () => (mode === 'quality' && selectedId == null ? det.rerun() : runner.rerun())

  const screenshot = () => {
    if (!frameId) {
      toast('아직 받은 영상이 없습니다', 'info')
      return
    }
    const a = document.createElement('a')
    a.href = frameUrl(frameId)
    a.download = `${frameId}.jpg`
    a.click()
  }
  const reconnect = async () => {
    try {
      await api.post('/camera/reconnect')
      toast('카메라를 다시 연결했습니다', 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  let badge = '연결 대기'
  if (frameId && frame) {
    if (!aiOn) badge = '연결됨'
    else if (mode === 'stack_height' && stackView) badge = stackCaption(stackView.judgement.status, stackView.judgement.tiers)
    else if (mode === 'quality') badge = '① 객체 검출 · ROI'
    else badge = '객체 검출'
  }

  return (
    <div className="cam">
      <div className="cam__view">
        {frame && (
          <FrameView frameId={frameId} width={frame.width} height={frame.height} view={roi}>
            {aiOn && mode === 'stack_height' && stackView && (
              <StackOverlay
                crucibles={stackView.result.output.crucibles}
                calib={calib.data ?? null}
                seat={stackView.judgement.seat_offset}
                offSeat={stackView.judgement.status === 'off_seat'}
                px={px}
              />
            )}
            {aiOn && mode !== 'stack_height' && detView && (
              <DetectionOverlay
                objects={detView.result.output.objects}
                px={px}
                frameW={detView.result.frame.width}
                frameH={detView.result.frame.height}
                avoid={avoid}
                onSelect={mode === 'quality' ? setSelectedId : undefined}
                selectedId={mode === 'quality' ? selectedId : undefined}
              />
            )}
          </FrameView>
        )}
        {!aiOn && <Crosshair />}

        <div className="cam__roi">
          <button type="button" onClick={() => setZoom(true)} aria-pressed={zoom}>
            ROI
          </button>
          <button type="button" onClick={() => setZoom(false)} aria-pressed={!zoom}>
            전체
          </button>
        </div>
        <ModeTabs className="cam__modes" mode={mode} onChange={selectMode} />
        <div className="cam__ai">
          <span>AI 표시</span>
          <Toggle checked={aiOn} onChange={toggleAi} label="AI 표시" />
        </div>
        <LiftControls className="cam__lift" />
        <span className="cam__label">CAM 01</span>
        <span className={`cam__badge${aiOn && mode === 'quality' && frameId ? ' cam__badge--accent' : ''}`}>{badge}</span>
      </div>

      <aside className="cam__side">
        {aiOn && panelOpen ? (
          <>
            {mode === 'detection' && (
              <DetectionPanel summary={detView?.summary ?? null} model={model} ms={ms} busy={det.busy} error={error} />
            )}
            {mode === 'quality' && (
              <QualityView verdict={qualityView?.verdict ?? null} crop={crop} model={model} ms={ms} busy={quality.busy} error={error} />
            )}
            {mode === 'stack_height' && (
              <StackPanel judgement={stackView?.judgement ?? null} model={model} ms={ms} busy={stack.busy} error={error} />
            )}
            <div className="cam__repeat">
              <span>계속 재기(1초)</span>
              <Toggle
                checked={continuous[mode]}
                onChange={(on) => setContinuous((c) => ({ ...c, [mode]: on }))}
                label="계속 재기(1초)"
              />
            </div>
            <div className="cam__actions">
              <Button onClick={() => setPanelOpen(false)}>닫기</Button>
              <Button variant="primary" onClick={rerun} disabled={runner.busy}>
                다시 재기
              </Button>
            </div>
          </>
        ) : (
          <CameraStatusCard
            resolution={frame ? `${frame.width} × ${frame.height}` : DEFAULT_RESOLUTION}
            measuring={aiOn && (runner.busy || continuous[mode])}
            recording={recording}
            onScreenshot={screenshot}
            onToggleRecording={() => setRecording((r) => !r)}
            onReconnect={reconnect}
          />
        )}
      </aside>
    </div>
  )
}

/** 014 centre reticle, shown while AI 표시 is off. */
function Crosshair() {
  return (
    <svg className="cam__crosshair" viewBox="0 0 252 252" width={252} height={252} aria-hidden="true">
      <circle cx="126" cy="126" r="104" fill="none" stroke="#11918c" strokeWidth="2" />
      <path d="M1 126h250M126 1v250" stroke="#11918c" strokeWidth="1.6" />
    </svg>
  )
}
