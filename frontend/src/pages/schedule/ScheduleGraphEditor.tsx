import { useState, type ReactNode } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import type { Stage } from '../../api/types'
import {
  CHIP_W,
  GRAPH_H,
  GRAPH_W,
  PLOT_LEFT,
  PLOT_RIGHT,
  Y_MAX_C,
  Y_TOP,
  Y_ZERO,
  layoutGraph,
  type GraphChip,
  type LineKind,
} from './graphLayout'
import { StageForm } from './StageForm'
import './ScheduleGraphEditor.css'

type Props = {
  stages: Stage[]
  onChange: (stages: Stage[]) => void
  /** Buttons drawn inside the card (저장 / 전체보기 / 시작하기). */
  children?: ReactNode
}

const LINE_COLORS: Record<LineKind, string> = { dry: '#ffb98a', heat: '#f05252', cool: '#3597e8' }
const Y_TICKS = Array.from({ length: 10 }, (_, i) => i * 200)
const FORM_W = 300
const FORM_H = 330

type Row = { x: number } & Partial<Record<LineKind, number>>

const fmt = (v: number) => String(Math.round(v * 100) / 100)

/**
 * Schedule graph (ref 017): the target profile drawn schematically, a dot at every stage corner and
 * value chips (rate / temperature / hold) beside them. Tapping a chip opens the StageForm popover.
 */
export function ScheduleGraphEditor({ stages, onChange, children }: Props) {
  // The popover belongs to the stage list it was opened on; any other change (heat count, another
  // schedule, a reload) closes it so it can never edit a stage that moved or vanished.
  const [opened, setOpened] = useState<{ chip: GraphChip; stages: Stage[] } | null>(null)
  const editing = opened && opened.stages === stages ? opened.chip : null
  const setEditing = (chip: GraphChip | null) => setOpened(chip && { chip, stages })
  const layout = layoutGraph(stages)

  const rows: Row[] = layout.vertices.map((v, i) => {
    const row: Row = { x: v.x }
    if (i > 0) row[layout.segments[i - 1]] = v.c
    if (i < layout.segments.length) row[layout.segments[i]] = v.c
    return row
  })

  const apply = (next: Stage) => {
    if (!editing) return
    onChange(stages.map((s, i) => (i === editing.stageIndex ? next : s)))
    setEditing(null)
  }

  const formLeft = editing
    ? editing.left + editing.width + 10 + FORM_W <= GRAPH_W
      ? editing.left + editing.width + 10
      : Math.max(8, editing.left - FORM_W - 10)
    : 0
  const formTop = editing ? Math.min(Math.max(8, editing.top - 40), GRAPH_H - FORM_H - 8) : 0

  return (
    <div className="graph" style={{ width: GRAPH_W, height: GRAPH_H }}>
      <LineChart
        className="graph__chart"
        width={GRAPH_W}
        height={GRAPH_H}
        data={rows}
        margin={{ top: Y_TOP, right: GRAPH_W - PLOT_RIGHT, bottom: GRAPH_H - Y_ZERO, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="#161e27" strokeWidth={1} />
        <XAxis type="number" dataKey="x" domain={[0, PLOT_RIGHT - PLOT_LEFT]} hide allowDataOverflow />
        <YAxis
          type="number"
          domain={[0, Y_MAX_C]}
          ticks={Y_TICKS}
          width={PLOT_LEFT}
          axisLine={false}
          tickLine={false}
          tickMargin={9}
          tickFormatter={(v: number) => `${v}°C`}
          tick={{ fill: '#8a96a2', fontSize: 12, fontWeight: 500 }}
          allowDataOverflow
        />
        {(Object.keys(LINE_COLORS) as LineKind[]).map((k) => (
          <Line
            key={k}
            dataKey={k}
            type="linear"
            stroke={LINE_COLORS[k]}
            strokeWidth={3}
            dot={false}
            activeDot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>

      {layout.dots.map((d, i) => (
        <span key={i} className="graph__dot" style={{ left: d.left, top: d.top }} />
      ))}
      {layout.durations.map((d) => (
        <span key={d.key} className="graph__duration" style={{ left: d.left, top: d.top }}>
          {d.text}
        </span>
      ))}
      {layout.chips.map((c) => (
        <button
          key={c.key}
          type="button"
          className={`graph-chip graph-chip--${c.variant}${c.width < CHIP_W[c.variant] ? ' graph-chip--narrow' : ''}${editing?.key === c.key ? ' graph-chip--active' : ''}`}
          style={{ left: c.left, top: c.top, width: c.width }}
          aria-label={`${c.title} ${fmt(c.value)}${c.unit}`}
          onClick={() => setEditing(c)}
        >
          <span className={`graph-chip__title${c.hot ? ' graph-chip__title--hot' : ''}`}>{c.title}</span>
          <span className="graph-chip__body">
            <span className="graph-chip__value">{fmt(c.value)}</span>
            <span className="graph-chip__unit">{c.unit}</span>
          </span>
        </button>
      ))}

      {children}
      <p className="graph__hint">곡선 위 칸을 눌러 온도·속도·유지시간을 입력합니다</p>

      {editing && (
        <>
          <div className="graph__scrim" onClick={() => setEditing(null)} />
          <div className="graph__popover" style={{ left: formLeft, top: formTop }}>
            <StageForm
              key={editing.key}
              title={`${editing.title} · ${stages[editing.stageIndex].name}`}
              stage={stages[editing.stageIndex]}
              focus={editing.field}
              onApply={apply}
              onCancel={() => setEditing(null)}
            />
          </div>
        </>
      )}
    </div>
  )
}
