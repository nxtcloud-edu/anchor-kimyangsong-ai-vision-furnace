import type { Mode } from '../../../api/types'
import './ModeTabs.css'

const MODE_TABS: { mode: Mode; label: string }[] = [
  { mode: 'detection', label: '객체 검출' },
  { mode: 'quality', label: '양품·불량' },
  { mode: 'stack_height', label: '적층 높이' },
]

/** AI-vision mode buttons, styled like 014's teal-outlined 적층 높이 button. */
export function ModeTabs({ mode, onChange, className = '' }: { mode: Mode; onChange: (m: Mode) => void; className?: string }) {
  return (
    <div className={`mode-tabs ${className}`.trim()} role="group" aria-label="AI 비전 모드">
      {MODE_TABS.map((t) => (
        <button
          key={t.mode}
          type="button"
          className="mode-tabs__btn"
          aria-pressed={t.mode === mode}
          onClick={() => onChange(t.mode)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
