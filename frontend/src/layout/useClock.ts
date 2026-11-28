import { useEffect, useState } from 'react'

const fmt = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit', hour12: true })

/** "오후 4:41" — refreshed every second so the minute flips on time. */
export function useClock(): string {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return fmt.format(now)
}
