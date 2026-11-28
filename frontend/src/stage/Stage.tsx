import { useEffect, useState, type ReactNode } from 'react'
import { STAGE_H, STAGE_W, stageScale } from './stageScale'

function useWindowSize() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

/** Fixed 1280×800 canvas scaled to the window; leftover space shows the theme background. */
export function Stage({ children }: { children: ReactNode }) {
  const { w, h } = useWindowSize()
  const { scale, offsetX, offsetY } = stageScale(w, h)
  return (
    <div className="stage-viewport">
      <div
        className="stage"
        data-testid="stage"
        style={{
          width: STAGE_W,
          height: STAGE_H,
          left: offsetX,
          top: offsetY,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  )
}
