import { useState, type ReactNode } from 'react'
import type { ViewRect } from './roi'
import { frameUrl } from './visionFormat'
import './FrameView.css'

type Props = {
  frameId: string | null
  width: number
  height: number
  /** Optional zoom (ROI) in frame pixels; defaults to the whole frame. */
  view?: ViewRect | null
  children?: ReactNode
}

type Shown = Omit<Props, 'frameId'> & { frameId: string }

/**
 * Camera frame letterboxed (contain) into its parent, with an SVG overlay whose viewBox is the
 * frame's own pixel size — so model coordinates draw 1:1 whatever the frame size.
 *
 * A new frame is preloaded off-screen; the previous image + overlay pair stays up until it has
 * loaded, then both swap together (no boxes over the wrong picture).
 */
export function FrameView(props: Props) {
  const [shown, setShown] = useState<Shown | null>(null)
  const { frameId } = props
  const current = frameId && shown?.frameId === frameId
  // Same frame → live props (overlay edits apply at once); new frame loading → keep the old pair.
  const pair: Props = current || !shown ? props : shown
  const swap = () => frameId && setShown({ ...props, frameId })
  return (
    <div className="frame-view">
      <Picture {...pair} />
      {frameId && !current && (
        <img
          className="frame-view__preload"
          src={frameUrl(frameId)}
          alt=""
          onLoad={swap}
          onError={swap}
          data-testid="frame-preload"
        />
      )}
    </div>
  )
}

function Picture({ frameId, width, height, view, children }: Props) {
  const [vx, vy, vw, vh] = view ?? [0, 0, width, height]
  return (
    <div className="frame-view__fit" style={{ ['--ar' as string]: vw / vh }}>
      <div
        className="frame-view__canvas"
        style={{
          left: `${(-vx / vw) * 100}%`,
          top: `${(-vy / vh) * 100}%`,
          width: `${(width / vw) * 100}%`,
          height: `${(height / vh) * 100}%`,
        }}
      >
        {frameId && (
          <img className="frame-view__img" src={frameUrl(frameId)} alt="" draggable={false} data-testid="frame-img" />
        )}
        <svg className="frame-view__svg" viewBox={`0 0 ${width} ${height}`} data-testid="frame-overlay">
          {children}
        </svg>
      </div>
    </div>
  )
}
