import type { ContentPreset } from '../../../api/types'

/** White product-label badge in place of the manufacturer logo (ref 015): brand, product, colour bar, CE. */
export function PresetBadge({ preset }: { preset: ContentPreset }) {
  return (
    <div className="preset-badge" aria-hidden="true">
      <div className="preset-badge__brand">{preset.brand}</div>
      <div className="preset-badge__product">{preset.product}</div>
      <div className="preset-badge__bar">
        <i style={{ background: '#a9c61a' }} />
        <i style={{ background: '#f1d10f' }} />
        <i style={{ background: '#f39a16' }} />
        <i style={{ background: '#e8875a' }} />
        <i style={{ background: '#54b1e0' }} />
        <i style={{ background: '#3fa2e0' }} />
        <i style={{ background: '#1b8fe0' }} />
      </div>
      <div className="preset-badge__label">{preset.label}</div>
      <div className="preset-badge__rule" />
      <div className="preset-badge__ce">CE</div>
    </div>
  )
}
