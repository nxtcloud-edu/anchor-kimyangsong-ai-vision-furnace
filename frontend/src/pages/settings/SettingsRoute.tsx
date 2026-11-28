import { Navigate, useParams } from 'react-router-dom'
import { SettingsLayout } from '../../layout/SettingsLayout'
import { DEFAULT_SETTINGS_PATH } from '../../layout/settingsTabs'
import { SETTINGS_PAGES } from './index'

/** /settings/:tab — looks the tab up in the registry; unknown tabs fall back to the default tab. */
export function SettingsRoute() {
  const { tab = '' } = useParams()
  const page = SETTINGS_PAGES[tab]
  if (!page) return <Navigate to={DEFAULT_SETTINGS_PATH} replace />
  const Body = page.component
  return (
    <SettingsLayout title={page.title} subtitle={page.subtitle} tall={page.tall}>
      {Body && <Body />}
    </SettingsLayout>
  )
}
