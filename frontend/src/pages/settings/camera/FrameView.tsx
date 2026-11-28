import type { ReactNode } from 'react'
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

/**
 * Camera frame letterboxed (contain) into its parent, with an SVG overlay whose viewBox is the
 * frame's own pixel size — so model coordinates draw 1:1 whatever the frame size.
 */
export function FrameView({ frameId, width, height, view, children }: Props) {
  const [vx, vy, vw, vh] = view ?? [0, 0, width, height]
  return (
    <div className="frame-view">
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
          {frameId && <img className="frame-view__img" src={frameUrl(frameId)} alt="" draggable={false} />}
          <svg className="frame-view__svg" viewBox={`0 0 ${width} ${height}`} data-testid="frame-overlay">
            {children}
          </svg>
        </div>
      </div>
    </div>
  )
}
