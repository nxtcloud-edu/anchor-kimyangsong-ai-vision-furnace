import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { EmptyPage } from '../pages/EmptyPage'
import { HomePage } from '../pages/home/HomePage'
import { SettingsRoute } from '../pages/settings/SettingsRoute'
import { DEFAULT_SETTINGS_PATH } from '../layout/settingsTabs'

const Gallery = import.meta.env.DEV ? lazy(() => import('../pages/dev/Gallery').then((m) => ({ default: m.Gallery }))) : null

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/schedule" element={<EmptyPage />} />
      <Route path="/schedule/new" element={<EmptyPage />} />
      <Route path="/schedule/:id/edit" element={<EmptyPage />} />
      <Route path="/settings" element={<Navigate to={DEFAULT_SETTINGS_PATH} replace />} />
      <Route path="/settings/:tab" element={<SettingsRoute />} />
      {Gallery && <Route path="/__gallery/:which" element={<Gallery />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
