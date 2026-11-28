import { useState, type ReactNode } from 'react'
import type { Schedule } from '../../api/types'
import './ScheduleList.css'

type Props = {
  schedules: Schedule[]
  selectedId: number | null
  onSelect: (id: number) => void
  onOpen: (id: number) => void
  onToggleFavorite: (s: Schedule) => void
  onAdd: () => void
  onDelete: () => void
}

function StarIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="27" height="27" aria-hidden="true">
      <path
        d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9Z"
        fill={on ? 'var(--warn)' : 'none'}
        stroke={on ? 'var(--warn)' : '#8994a0'}
        strokeWidth={on ? 1.4 : 1.2}
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 14 18" width="12" height="17" aria-hidden="true" fill="currentColor">
      <rect x="0" y="1.5" width="14" height="2.6" rx="1" />
      <rect x="4.5" y="0" width="5" height="2" rx="0.8" />
      <path d="M1.3 5h11.4l-1 12.2a1 1 0 0 1-1 .8H3.3a1 1 0 0 1-1-.8Z" />
    </svg>
  )
}

function Section({
  title,
  icon,
  count,
  level = 0,
  defaultOpen = true,
  children,
}: {
  title: string
  icon?: ReactNode
  count: number
  level?: 0 | 1
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={`sched-section sched-section--l${level}`}>
      <button type="button" className="sched-section__head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={`sched-section__caret${open ? ' sched-section__caret--open' : ''}`} aria-hidden="true" />
        {icon}
        <span className="sched-section__title">{title}</span>
        <span className="sched-section__count">{count}</span>
      </button>
      {open && <div className="sched-section__items">{children}</div>}
    </div>
  )
}

/** Left column of ref 017: + 추가 / 삭제, ★ 즐겨찾기, 전체 스케줄 with folders, star toggles. */
export function ScheduleList({ schedules, selectedId, onSelect, onOpen, onToggleFavorite, onAdd, onDelete }: Props) {
  const favorites = schedules.filter((s) => s.favorite)
  // Newest first in the full list, like the reference (고투명 → 스피드 → 표준).
  const all = [...schedules].sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
  const folders = [...new Set(all.map((s) => s.folder).filter(Boolean))]
  const root = all.filter((s) => !s.folder)

  const item = (s: Schedule) => {
    const selected = s.id === selectedId
    return (
      <div key={s.id} className={`sched-item${selected ? ' sched-item--selected' : ''}`}>
        <button
          type="button"
          className="sched-item__pick"
          aria-pressed={selected}
          title={s.name}
          onClick={() => onSelect(s.id!)}
          onDoubleClick={() => onOpen(s.id!)}
        >
          <span className="sched-item__radio" aria-hidden="true" />
          <span className="sched-item__name">{s.name}</span>
        </button>
        <button
          type="button"
          className="sched-item__star"
          aria-label={s.favorite ? `${s.name} 즐겨찾기 해제` : `${s.name} 즐겨찾기`}
          aria-pressed={s.favorite}
          onClick={() => onToggleFavorite(s)}
        >
          <StarIcon on={s.favorite} />
        </button>
      </div>
    )
  }

  return (
    <aside className="sched-list">
      <div className="sched-list__head">
        <h2 className="sched-list__title">스케줄</h2>
        <span className="sched-list__total">{schedules.length}개</span>
      </div>
      <div className="sched-list__actions">
        <button type="button" className="sched-list__btn" onClick={onAdd}>
          + 추가
        </button>
        <button type="button" className="sched-list__btn sched-list__btn--delete" disabled={selectedId == null} onClick={onDelete}>
          <TrashIcon />
          삭제
        </button>
      </div>
      <div className="sched-list__tree">
        <Section title="즐겨찾기" icon={<span className="sched-section__star">★</span>} count={favorites.length}>
          {favorites.map(item)}
        </Section>
        <Section title="전체 스케줄" count={schedules.length}>
          {folders.map((f) => {
            const inFolder = all.filter((s) => s.folder === f)
            const holdsSelection = inFolder.some((s) => s.id === selectedId)
            return (
              <Section key={`${f}-${holdsSelection}`} title={f} count={inFolder.length} level={1} defaultOpen={holdsSelection}>
                {inFolder.map(item)}
              </Section>
            )
          })}
          {root.map(item)}
        </Section>
      </div>
    </aside>
  )
}
