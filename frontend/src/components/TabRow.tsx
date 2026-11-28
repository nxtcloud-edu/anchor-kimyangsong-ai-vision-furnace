import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import './TabRow.css'

export type TabItem = { key: string; label: string; to: string; icon?: ReactNode }

/** Horizontally scrolling row of large tab buttons; the active one gets the teal outline. */
export function TabRow({ items, activeKey }: { items: TabItem[]; activeKey?: string }) {
  return (
    <nav className="tabrow">
      {items.map((t) => (
        <NavLink
          key={t.key}
          to={t.to}
          className="tabrow__tab"
          aria-current={t.key === activeKey ? 'page' : undefined}
        >
          {t.icon && <span className="tabrow__icon">{t.icon}</span>}
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
