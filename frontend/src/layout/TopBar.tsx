import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCurrentSchedule } from '../api/useCurrentSchedule'
import { GearIcon, HomeIcon, ScheduleIcon } from '../components/icons'
import { useLive, type Connection } from '../store/live'
import { DEFAULT_SETTINGS_PATH } from './settingsTabs'
import { useClock } from './useClock'
import './TopBar.css'

type NavTab = { label: string; to: string; icon: ReactNode; match: (path: string) => boolean }

/** The schedule edit/add forms are settings-style screens (refs 005/006 highlight 설정). */
const isScheduleForm = (p: string) => p === '/schedule/new' || /^\/schedule\/[^/]+\/edit$/.test(p)

const TABS: NavTab[] = [
  { label: '홈', to: '/', icon: <HomeIcon />, match: (p) => p === '/' },
  { label: '스케줄', to: '/schedule', icon: <ScheduleIcon />, match: (p) => p.startsWith('/schedule') && !isScheduleForm(p) },
  { label: '설정', to: DEFAULT_SETTINGS_PATH, icon: <GearIcon />, match: (p) => p.startsWith('/settings') || isScheduleForm(p) },
]

const CONN_LABEL: Record<Connection, string> = {
  open: '연결됨',
  closed: '연결 끊김',
  connecting: '연결 중',
}

/** Top navigation bar: 홈/스케줄/설정 tabs, connection state, schedule, temperature, clock. */
export function TopBar() {
  const { pathname } = useLocation()
  const connection = useLive((s) => s.connection)
  const temp = useLive((s) => s.furnace?.temp_c)
  const scheduleName = useCurrentSchedule().name || '—'
  const clock = useClock()
  // The home screen shows schedule and temperature in its own header, so the bar omits them (ref 021).
  const isHome = pathname === '/'

  return (
    <header className={`topbar${isHome ? ' topbar--home' : ''}`}>
      <nav className="topbar__tabs">
        {TABS.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="topbar__tab"
            aria-current={t.match(pathname) ? 'page' : undefined}
          >
            {t.icon}
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="topbar__info">
        <div className={`topbar__cell topbar__conn topbar__conn--${connection}`}>{CONN_LABEL[connection]}</div>
        {!isHome && (
          <>
            <div className="topbar__cell topbar__sched">
              <span>{scheduleName}</span>
            </div>
            <div className="topbar__cell topbar__temp">{temp === undefined ? '—' : `${Math.round(temp)}°C`}</div>
          </>
        )}
        <div className="topbar__cell topbar__clock">{clock}</div>
      </div>
    </header>
  )
}
