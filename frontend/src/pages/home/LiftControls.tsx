import { furnaceApi, type LiftAction } from '../../api/furnace'
import { errorMessage } from '../../api/errors'
import { ArrowDownIcon, ArrowUpIcon } from '../../components/icons'
import { toast } from '../../components/Toast'
import { useLive } from '../../store/live'
import './LiftControls.css'

async function move(action: LiftAction) {
  try {
    useLive.setState({ furnace: await furnaceApi.lift(action) })
  } catch (e) {
    toast(errorMessage(e), 'error')
  }
}

/** Tray lift buttons 내리기 / 멈추기 / 올리기. Server refusals (hand, tray limit) become a red toast. */
export function LiftControls({ className = '' }: { className?: string }) {
  return (
    <div className={`lift-controls ${className}`.trim()}>
      <button type="button" className="lift-btn" onClick={() => move('down')}>
        <ArrowDownIcon />
        내리기
      </button>
      <button type="button" className="lift-btn lift-btn--stop" onClick={() => move('stop')}>
        <span className="lift-btn__square" aria-hidden="true" />
        멈추기
      </button>
      <button type="button" className="lift-btn" onClick={() => move('up')}>
        <ArrowUpIcon />
        올리기
      </button>
    </div>
  )
}
