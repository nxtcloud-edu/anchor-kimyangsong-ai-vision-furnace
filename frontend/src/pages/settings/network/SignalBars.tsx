/** Four rising bars; bars up to the signal strength are teal, the rest grey. */
export function SignalBars({ signal }: { signal: number }) {
  const lit = signal >= 75 ? 4 : signal >= 50 ? 3 : signal >= 30 ? 2 : 1
  const heights = [10, 18, 27, 36]
  return (
    <svg width="36" height="38" viewBox="0 0 36 38" aria-hidden>
      {heights.map((h, i) => (
        <rect key={i} x={i * 9.5} y={38 - h} width="6.5" height={h} rx="1" fill={i < lit ? '#24d2ca' : '#3c4752'} />
      ))}
    </svg>
  )
}
