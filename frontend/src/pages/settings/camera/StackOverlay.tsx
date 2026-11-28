import type { Crucible, SeatOffset, StackCalib } from '../../../api/types'
import { DANGER_COLOR, tierColor } from './colors'

type Props = {
  crucibles: Crucible[]
  calib: StackCalib | null
  seat?: SeatOffset
  /** Server status decides the seat dot colour (green on seat, red when the server says off_seat). */
  offSeat?: boolean
  /** Frame units per screen pixel. */
  px: number
}

const pts = (poly: [number, number][]) => poly.map(([x, y]) => `${x},${y}`).join(' ')

/** Tier polygons, purple danger line and seat-centre marker (video 0:45–1:21). */
export function StackOverlay({ crucibles, calib, seat, offSeat, px }: Props) {
  const tiers = [...crucibles].sort((a, b) => a.tier - b.tier)
  return (
    <g className="stack-overlay">
      {tiers.map((c) => (
        <polygon
          key={c.tier}
          points={pts(c.polygon)}
          fill={tierColor(c.tier)}
          fillOpacity={0.42}
          stroke="#1b1840"
          strokeWidth={2.4 * px}
          strokeLinejoin="round"
          data-testid={`tier-${c.tier}`}
        />
      ))}
      {calib && (
        <>
          <polyline
            points={pts(calib.danger_line)}
            fill="none"
            stroke={DANGER_COLOR}
            strokeWidth={4 * px}
            strokeLinecap="round"
            strokeLinejoin="round"
            data-testid="danger-line"
          />
          <text
            x={calib.danger_line[0][0]}
            y={calib.danger_line[0][1] + 16 * px}
            fontSize={11 * px}
            fontWeight={800}
            fill={DANGER_COLOR}
            textAnchor="middle"
          >
            LIMIT
          </text>
          <SeatMarker calib={calib} seat={seat} offSeat={offSeat} px={px} />
        </>
      )}
    </g>
  )
}

function SeatMarker({ calib, seat, offSeat, px }: { calib: StackCalib; seat?: SeatOffset; offSeat?: boolean; px: number }) {
  const [cx, cy] = calib.seat_center
  const arm = 12 * px
  return (
    <g data-testid="seat-marker">
      <circle cx={cx} cy={cy} r={Math.max(calib.seat_tolerance_px, 7 * px)} fill="none" stroke="#fff" strokeWidth={1.5 * px} strokeDasharray={`${3 * px} ${2 * px}`} />
      <path d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} stroke="#111" strokeWidth={4 * px} />
      <path d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} stroke="#fff" strokeWidth={2 * px} />
      {seat && (
        <circle
          cx={cx + seat.u}
          cy={cy + seat.v}
          r={4.5 * px}
          fill={offSeat ? '#EF4444' : '#22C55E'}
          stroke="#111"
          strokeWidth={1.2 * px}
        />
      )}
    </g>
  )
}
