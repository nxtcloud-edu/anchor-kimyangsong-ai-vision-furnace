import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import './ProcessCard.css'

export type ProcessMetric = { label: string; value: string; unit?: string }

type Props = {
  title: string
  desc: string
  badge: string
  metrics: ProcessMetric[]
  actionLabel: string
  onAction: () => void
  disabled?: boolean
}

/** Panel with a status badge, two big metric cards and a full-width start button (refs 001 / 003). */
export function ProcessCard({ title, desc, badge, metrics, actionLabel, onAction, disabled }: Props) {
  return (
    <Card variant="panel" className="process">
      <div className="process__head">
        <div>
          <h2 className="process__title">{title}</h2>
          <p className="process__desc">{desc}</p>
        </div>
        <span className="process__badge">{badge}</span>
      </div>
      <div className="process__metrics">
        {metrics.map((m) => (
          <Card key={m.label} className="process__metric">
            <p className="process__label">{m.label}</p>
            <p className="process__value">
              <span>{m.value}</span>
              {m.unit && <span className="process__unit">{m.unit}</span>}
            </p>
          </Card>
        ))}
      </div>
      <Button variant="primary" size="lg" className="process__action" disabled={disabled} onClick={onAction}>
        {actionLabel}
      </Button>
    </Card>
  )
}
