import { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { useLiveSocket } from '../api/useLiveSocket'
import { Toaster } from '../components/Toast'
import { HandAlarmBanner } from '../layout/HandAlarmBanner'
import { TopBar } from '../layout/TopBar'
import { Stage } from '../stage/Stage'
import { AppRoutes } from './routes'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

function Shell() {
  useLiveSocket('/ws')
  return (
    <Stage>
      <TopBar />
      <main className="page">
        <Suspense fallback={null}>
          <AppRoutes />
        </Suspense>
      </main>
      <HandAlarmBanner />
      <Toaster />
    </Stage>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
