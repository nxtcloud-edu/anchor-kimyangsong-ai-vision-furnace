import { useEffect, useState } from 'react'
import { api, ApiError } from '../api/client'
import { toast } from '../components/toastStore'
import { useLive } from '../store/live'
import './DemoPanel.css'
import { useDemoHotkey } from './useDemoHotkey'

const SPEEDS = [1, 10, 60, 600]

/**
 * Presenter panel, fixed to the browser's bottom-right and rendered OUTSIDE the 1280×800 stage,
 * so recording only the stage never shows it. Entirely inert unless /api/demo answers (DEMO_PANEL=1).
 */
export function DemoPanel() {
  const [open, setOpen] = useDemoHotkey()
  const [scenarios, setScenarios] = useState<string[] | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const speed = useLive((s) => s.speed)

  useEffect(() => {
    let alive = true
    api
      .get<string[]>('/demo/scenarios')
      .then((list) => alive && setScenarios(list))
      .catch(() => alive && setScenarios(null))
    return () => {
      alive = false
    }
  }, [])

  if (!open || scenarios === null) return null

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
    } catch (e) {
      toast(e instanceof ApiError ? e.detail : '시연 요청에 실패했습니다', 'error')
    }
  }

  return (
    <aside className="demo-panel" data-testid="demo-panel" aria-label="시연 패널">
      <header className="demo-panel__head">
        <strong>시연 패널</strong>
        <button type="button" aria-label="닫기" onClick={() => setOpen(false)}>
          ×
        </button>
      </header>
      <section>
        <h4>시나리오</h4>
        <div className="demo-panel__grid">
          {scenarios.map((name) => (
            <button
              key={name}
              type="button"
              data-testid="demo-scenario"
              aria-pressed={active === name}
              onClick={() =>
                run(async () => {
                  await api.post('/demo/scenario', { name })
                  setActive(name)
                })
              }
            >
              {name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h4>배속</h4>
        <div className="demo-panel__row">
          {SPEEDS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={speed === f}
              onClick={() => run(() => api.post('/demo/speed', { factor: f }))}
            >
              ×{f}
            </button>
          ))}
        </div>
      </section>
      <button type="button" className="demo-panel__skip" onClick={() => run(() => api.post('/demo/skip-stage'))}>
        다음 단계로 건너뛰기
      </button>
      <p className="demo-panel__hint">Shift+D로 닫기</p>
    </aside>
  )
}
