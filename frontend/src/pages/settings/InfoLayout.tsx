import type { ReactNode } from 'react'
import { Card } from '../../components/Card'
import './InfoLayout.css'

type Props = {
  title: string
  desc: string
  badge: string
  rows: { label: string; value: string }[]
  icon: ReactNode
  sideTitle: string
  sideDesc: string
  /** Buttons stacked at the bottom of the right card. */
  actions: ReactNode
  /** Ref 007: the cards run 10px lower than in 009. */
  tall?: boolean
}

/** Table card (left) + icon/actions card (right) shared by 장치 정보 (007) and 소프트웨어 업데이트 (009). */
export function InfoLayout({ title, desc, badge, rows, icon, sideTitle, sideDesc, actions, tall }: Props) {
  return (
    <Card variant="panel" className={tall ? 'info info--tall' : 'info'}>
      <Card className="info__table">
        <div className="info__head">
          <h2 className="info__title">{title}</h2>
          <span className="info__badge">{badge}</span>
        </div>
        <p className="info__desc">{desc}</p>
        <dl className="info__rows">
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="info__side">
        <div className="info__icon">{icon}</div>
        <h2 className="info__sidetitle">{sideTitle}</h2>
        <p className="info__sidedesc">{sideDesc}</p>
        <div className="info__actions">{actions}</div>
      </Card>
    </Card>
  )
}
