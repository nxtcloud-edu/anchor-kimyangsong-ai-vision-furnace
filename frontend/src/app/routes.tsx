import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { HomePage } from '../pages/home/HomePage'
import { ScheduleEditPage } from '../pages/schedule/ScheduleEditPage'
import { SettingsRoute } from '../pages/settings/SettingsRoute'
import { DEFAULT_SETTINGS_PATH } from '../layout/settingsTabs'

// The schedule graph pulls in Recharts; load it with the screen.
const SchedulePage = lazy(() => import('../pages/schedule/SchedulePage').then((m) => ({ default: m.SchedulePage })))
const Gallery = import.meta.env.DEV ? lazy(() => import('../pages/dev/Gallery').then((m) => ({ default: m.Gallery }))) : null

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/schedule" element={<SchedulePage />} />
      <Route path="/schedule/new" element={<ScheduleEditPage />} />
      <Route path="/schedule/:id/edit" element={<ScheduleEditPage />} />
      <Route path="/settings" element={<Navigate to={DEFAULT_SETTINGS_PATH} replace />} />
      <Route path="/settings/:tab" element={<SettingsRoute />} />
      {Gallery && <Route path="/__gallery/:which" element={<Gallery />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
