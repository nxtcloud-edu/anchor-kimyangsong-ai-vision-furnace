import { useEffect, useState } from 'react'

/** Open state of the demo panel: toggled by Shift+D, or opened initially by `?demo=1`. */
export function useDemoHotkey(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).get('demo') === '1')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key !== 'D' && e.key !== 'd') return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      setOpen((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return [open, setOpen]
}
