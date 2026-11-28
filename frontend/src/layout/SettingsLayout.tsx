import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/Button'
import { TabRow } from '../components/TabRow'
import { SETTINGS_TAB_ICONS } from './settingsTabIcons'
import { SETTINGS_TABS } from './settingsTabs'
import './SettingsLayout.css'

const TAB_ITEMS = SETTINGS_TABS.map((t) => ({ key: t.key, label: t.label, to: t.path, icon: SETTINGS_TAB_ICONS[t.key] }))

type Props = { title: string; subtitle: string; children?: ReactNode; /** ‹ 닫기 target; home by default. */ onClose?: () => void; tall?: boolean }

/** Settings page frame: title, subtitle, ‹ 닫기 (back to home), scrolling tab row, body area. */
export function SettingsLayout({ title, subtitle, children, onClose, tall = false }: Props) {
  const navigate = useNavigate()
  const { tab } = useParams()
  return (
    <div className={tall ? 'settings settings--tall' : 'settings'}>
      <div className="settings__head">
        <h1 className="settings__title">{title}</h1>
        <p className="settings__subtitle">{subtitle}</p>
        <Button className="settings__close" onClick={onClose ?? (() => navigate('/'))}>
          ‹ 닫기
        </Button>
      </div>
      <TabRow items={TAB_ITEMS} activeKey={tab} />
      <div className="settings__body">{children}</div>
    </div>
  )
}
