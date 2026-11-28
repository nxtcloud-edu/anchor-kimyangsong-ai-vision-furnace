import { useState } from 'react'
import { errorMessage } from '../../api/errors'
import { furnaceApi } from '../../api/furnace'
import { useCurrentSchedule } from '../../api/useCurrentSchedule'
import { PlayIcon } from '../../components/icons'
import { toast } from '../../components/Toast'
import { isRunActive, isStoppable, statusBadge } from '../../domain/furnaceStatus'
import { formatHMS, profilePoints } from '../../domain/profile'
import { useLive } from '../../store/live'
import { FurnaceIllustration } from './FurnaceIllustration'
import { HomeHeader } from './HomeHeader'
import { LiftControls } from './LiftControls'
import { StagePanel } from './StagePanel'
import { StartConfirmModal } from './StartConfirmModal'
import { TempChart } from './TempChart'
import './HomePage.css'

const AMBIENT_C = 25
const START_CONFIRM_SECONDS = 5

/** Home (refs 020 running / 021 idle): schedule header, furnace + controls, temperature chart, stage panel. */
export function HomePage() {
  const furnace = useLive((s) => s.furnace)
  const { schedule, name } = useCurrentSchedule()
  const [confirming, setConfirming] = useState(false)

  const active = isRunActive(furnace)
  const status = furnace?.status ?? 'idle'
  const stages = schedule?.stages ?? []
  const index = active ? Math.max(0, furnace!.stage_index) : 0
  const badge = statusBadge(furnace, active ? stages[index] : undefined)
  const tempC = furnace?.temp_c ?? AMBIENT_C

  const profile = profilePoints(stages, AMBIENT_C)
  const profileMin = profile.at(-1)?.tMin ?? 0
  const showRun = active || status === 'done' || status === 'stopped'
  const totalMin = showRun && furnace!.total_s > 0 ? Math.max(profileMin, furnace!.total_s / 60) : profileMin
  const remainingS = active ? furnace!.remaining_s : status === 'done' ? 0 : profileMin * 60

  const startConfirmed = async () => {
    setConfirming(false)
    if (schedule?.id == null) return
    try {
      const res = await furnaceApi.start(schedule.id)
      useLive.setState({ furnace: res.state })
      if (res.notice) toast(res.notice, 'info')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const stop = async () => {
    try {
      useLive.setState({ furnace: await furnaceApi.stop() })
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="home">
      <HomeHeader scheduleName={name} tempC={tempC} remaining={formatHMS(remainingS)} />

      <section className="home-panel home-panel--left">
        <div className="home-furnace">
          <FurnaceIllustration badge={badge} tempC={tempC} />
        </div>
        <LiftControls className="home-lift" />
        <button type="button" className="home-action home-action--stop" disabled={!isStoppable(furnace)} onClick={stop}>
          <span className="home-action__stop-mark" aria-hidden="true" />
          정지
        </button>
        <button
          type="button"
          className="home-action home-action--start"
          disabled={active || schedule?.id == null}
          onClick={() => setConfirming(true)}
        >
          <PlayIcon />
          스케줄 시작
        </button>
      </section>

      <section className="home-panel home-panel--right">
        <TempChart
          profile={profile}
          history={showRun ? (furnace?.history ?? []) : []}
          totalMin={totalMin}
          progress={showRun ? (furnace?.progress ?? 0) : 0}
        />
        <div className="home-divider" />
        <StagePanel schedule={schedule} index={index} />
      </section>

      <StartConfirmModal
        open={confirming}
        seconds={START_CONFIRM_SECONDS}
        onConfirm={startConfirmed}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}
