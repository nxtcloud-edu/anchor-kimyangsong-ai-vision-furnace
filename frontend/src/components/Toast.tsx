import { useToasts } from './toastStore'
import './Toast.css'

// oxlint-disable-next-line react/only-export-components -- toast() is the public API next to <Toaster />
export { toast } from './toastStore'
export type { ToastTone } from './toastStore'

/** Renders queued toasts; mount once inside the stage. */
export function Toaster() {
  const items = useToasts((s) => s.items)
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}
