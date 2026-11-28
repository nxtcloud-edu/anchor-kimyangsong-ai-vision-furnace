import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Toaster } from '../../../components/Toast'
import { ZIRCONIA_STAGES } from '../../../domain/testData'
import { ContentHubPage } from './ContentHubPage'

const BRANDS = ['3M', 'Dentsply', 'Ivoclar', 'Kuraray']
const PRESETS = [
  { id: 'kuraray-katana-ht', brand: 'Kuraray', product: 'KATANA Zirconia HT', label: '표준 소성', stages: ZIRCONIA_STAGES },
  { id: '3m-lava-esthetic', brand: '3M', product: 'Lava Esthetic', label: '표준 소성', stages: ZIRCONIA_STAGES },
  { id: 'dentsply-cercon-xt-ml', brand: 'Dentsply', product: 'Cercon xt ML', label: '표준 소성', stages: ZIRCONIA_STAGES },
]

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
let fetchMock: ReturnType<typeof vi.fn>

function renderHub() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ContentHubPage />
      <Toaster />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://x')
    if (init?.method === 'POST') return json({ id: 9, name: 'Lava Esthetic 표준 소성', folder: '콘텐츠허브', favorite: false, stages: ZIRCONIA_STAGES })
    const brand = url.searchParams.get('brand')
    return json({ brands: BRANDS, presets: PRESETS.filter((p) => !brand || p.brand === brand) })
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

test('content hub brand filter', async () => {
  renderHub()
  expect(await screen.findAllByRole('article')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: '3M' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/contenthub?brand=3M', expect.anything()))
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1))
  expect(screen.getByRole('article')).toHaveTextContent('Lava Esthetic')
  expect(screen.getByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
})

test('download shows toast', async () => {
  renderHub()
  const cards = await screen.findAllByRole('article')
  fireEvent.click(within(cards[1]).getByRole('button', { name: /다운로드/ }))
  expect(await screen.findByText('내 스케줄에 추가했습니다')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/contenthub/3m-lava-esthetic/download', expect.objectContaining({ method: 'POST' }))
})

test('상세보기 opens the stage table', async () => {
  renderHub()
  const cards = await screen.findAllByRole('article')
  fireEvent.click(within(cards[0]).getByRole('button', { name: '상세보기' }))
  const dialog = screen.getByRole('dialog', { name: 'KATANA Zirconia HT' })
  expect(dialog).toHaveTextContent('1,530°C')
  expect(dialog).toHaveTextContent('02:00:00')
})
