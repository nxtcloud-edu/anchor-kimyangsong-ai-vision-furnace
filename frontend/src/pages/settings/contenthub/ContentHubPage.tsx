import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { downloadPreset, useContentHub } from '../../../api/contenthub'
import { errorMessage } from '../../../api/errors'
import { SCHEDULES_KEY } from '../../../api/schedules'
import type { ContentPreset } from '../../../api/types'
import { toast } from '../../../components/Toast'
import { PresetBadge } from './PresetBadge'
import { PresetDetailModal } from './PresetDetailModal'
import './ContentHubPage.css'

const FALLBACK_BRANDS = ['3M', 'Dentsply', 'Ivoclar', 'Kuraray']
const SEARCH_DEBOUNCE_MS = 250

function SearchIcon() {
  return (
    <svg className="hub-search__icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="9" cy="7" r="4.3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M6 10.2 3 13.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/** 콘텐츠허브 (ref 015): search + brand chips, preset cards with 상세보기 / 다운로드. */
export function ContentHubPage() {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [brand, setBrand] = useState<string | null>(null)
  const [detail, setDetail] = useState<ContentPreset | null>(null)
  const { data } = useContentHub(q, brand)

  useEffect(() => {
    const id = setTimeout(() => setQ(text), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [text])

  const download = async (p: ContentPreset) => {
    try {
      await downloadPreset(p.id)
      await qc.invalidateQueries({ queryKey: SCHEDULES_KEY })
      toast('내 스케줄에 추가했습니다', 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const chips: (string | null)[] = [null, ...(data?.brands ?? FALLBACK_BRANDS)]
  const presets = data?.presets ?? []

  return (
    <div className="hub">
      <div className="hub-bar">
        <label className="hub-search">
          <input
            type="search"
            className="hub-search__input"
            placeholder="찾으시는 콘텐츠 키워드를 입력해주세요"
            aria-label="콘텐츠 검색"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setQ(text)}
          />
          <SearchIcon />
        </label>
        {chips.map((b) => (
          <button
            key={b ?? 'all'}
            type="button"
            className="hub-chip"
            aria-pressed={brand === b}
            onClick={() => setBrand(b)}
          >
            {b ?? '전체'}
          </button>
        ))}
      </div>

      <div className="hub-rules" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="hub-grid">
        {presets.map((p) => (
          <article key={p.id} className="hub-card" aria-label={p.product}>
            <PresetBadge preset={p} />
            <div className="hub-card__brand">{p.brand}</div>
            <div className="hub-card__product">{p.product}</div>
            <div className="hub-card__label">{p.label}</div>
            <div className="hub-card__actions">
              <button type="button" className="hub-btn" onClick={() => setDetail(p)}>
                상세보기
              </button>
              <button type="button" className="hub-btn hub-btn--download" onClick={() => download(p)}>
                ↓ 다운로드
              </button>
            </div>
          </article>
        ))}
        {data && presets.length === 0 && <p className="hub-empty">검색 결과가 없습니다</p>}
      </div>

      <PresetDetailModal preset={detail} onClose={() => setDetail(null)} onDownload={download} />
    </div>
  )
}
