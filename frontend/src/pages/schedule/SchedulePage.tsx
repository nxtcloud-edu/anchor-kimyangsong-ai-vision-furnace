import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../../api/errors'
import { furnaceApi } from '../../api/furnace'
import { SCHEDULES_KEY, scheduleApi, useSchedules } from '../../api/schedules'
import type { Schedule } from '../../api/types'
import { Button } from '../../components/Button'
import { PlayIcon } from '../../components/icons'
import { Modal } from '../../components/Modal'
import { toast } from '../../components/Toast'
import { resolveCurrentSchedule } from '../../domain/currentSchedule'
import { formatTemp } from '../../domain/format'
import { HEAT_COUNTS, formatHM, heatStageCount, maxTemp, setHeatStageCount, totalMinutes, validateStages } from '../../domain/stages'
import { useLive } from '../../store/live'
import { useSelection } from '../../store/selection'
import { ProtocolModal } from '../home/ProtocolModal'
import { StartConfirmModal } from '../home/StartConfirmModal'
import { ScheduleGraphEditor } from './ScheduleGraphEditor'
import { ScheduleList } from './ScheduleList'
import { useScheduleDraft } from './useScheduleDraft'
import './SchedulePage.css'

const START_CONFIRM_SECONDS = 5

function PencilIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M2 14l.8-3.6L10.9 2.3a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2L5.6 13.2Z" />
      <path d="m9.4 3.8 2.8 2.8" />
    </svg>
  )
}

function ExpandIcon() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9" />
    </svg>
  )
}

/** 스케줄 (ref 017): schedule tree on the left, name / heat stages / summary and the graph editor. */
export function SchedulePage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: schedules = [] } = useSchedules()
  const furnace = useLive((s) => s.furnace)
  const selectedId = useSelection((s) => s.selectedScheduleId)
  const selectSchedule = useSelection((s) => s.selectSchedule)

  const shown = schedules.find((s) => s.id === selectedId) ?? resolveCurrentSchedule(schedules, furnace, selectedId)
  const { current, dirty, edit, reset } = useScheduleDraft(shown)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [starting, setStarting] = useState(false)
  const [protocol, setProtocol] = useState(false)

  const stages = current?.stages ?? []
  const heatCount = heatStageCount(stages)
  const error = validateStages(stages)
  const refresh = () => qc.invalidateQueries({ queryKey: SCHEDULES_KEY })

  const save = async (s: Schedule): Promise<boolean> => {
    if (s.id == null) return false
    try {
      await scheduleApi.update({ ...s, id: s.id })
      await refresh()
      reset()
      return true
    } catch (e) {
      toast(errorMessage(e), 'error')
      return false
    }
  }

  const onSave = async () => {
    if (current && (await save(current))) toast('스케줄을 저장했습니다', 'success')
  }

  const onDelete = async () => {
    setConfirmDelete(false)
    if (current?.id == null) return
    try {
      await scheduleApi.remove(current.id)
      selectSchedule(null)
      await refresh()
      toast('스케줄을 삭제했습니다', 'info')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const onToggleFavorite = async (s: Schedule) => {
    try {
      await scheduleApi.favorite(s.id!, !s.favorite)
      await refresh()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const onStartConfirmed = async () => {
    setStarting(false)
    if (current?.id == null) return
    // Start what the user sees: unsaved edits are saved first.
    if (dirty && !(await save(current))) return
    try {
      const res = await furnaceApi.start(current.id)
      useLive.setState({ furnace: res.state })
      selectSchedule(current.id)
      if (res.notice) toast(res.notice, 'info')
      navigate('/')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="sched">
      <ScheduleList
        schedules={schedules}
        selectedId={current?.id ?? null}
        onSelect={selectSchedule}
        onOpen={(id) => navigate(`/schedule/${id}/edit`)}
        onToggleFavorite={onToggleFavorite}
        onAdd={() => navigate('/schedule/new')}
        onDelete={() => setConfirmDelete(true)}
      />

      <section className="sched-main">
        <label className="sched-field sched-field--name">
          <span className="sched-field__label">스케줄 이름</span>
          <input
            className="sched-name"
            value={current?.name ?? ''}
            aria-label="스케줄 이름"
            disabled={!current}
            onChange={(e) => edit({ name: e.target.value })}
          />
        </label>
        <div className="sched-field sched-field--heat">
          <span className="sched-field__label">가열 단계</span>
          <div className="sched-heat">
            {HEAT_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                className="sched-heat__btn"
                aria-pressed={heatCount === n}
                disabled={!current}
                onClick={() => edit({ stages: setHeatStageCount(stages, n) })}
              >
                {n}단
              </button>
            ))}
          </div>
        </div>
        <div className="sched-stat sched-stat--max">
          <span className="sched-stat__label">최고 온도</span>
          <span className="sched-stat__value">{current ? formatTemp(maxTemp(stages)) : '–'}</span>
        </div>
        <div className="sched-stat sched-stat--total">
          <span className="sched-stat__label">총시간</span>
          <span className="sched-stat__value">{current ? formatHM(totalMinutes(stages)) : '–'}</span>
        </div>

        <div className="sched-graph">
          <ScheduleGraphEditor key={current?.id ?? 'none'} stages={stages} onChange={(next) => edit({ stages: next })}>
            <Button variant="primary" className="sched-graph__btn sched-graph__save" disabled={!current || error !== null} onClick={onSave}>
              저장
            </Button>
            <Button
              className="sched-graph__btn sched-graph__edit"
              disabled={current?.id == null}
              onClick={() => navigate(`/schedule/${current!.id}/edit`)}
            >
              <PencilIcon />
              수정
            </Button>
            <Button className="sched-graph__btn sched-graph__all" disabled={!current} onClick={() => setProtocol(true)}>
              <ExpandIcon />
              전체보기
            </Button>
            <Button
              variant="primary"
              className="sched-graph__btn sched-graph__start"
              disabled={!current || error !== null}
              onClick={() => setStarting(true)}
            >
              <PlayIcon size={20} />
              시작하기
            </Button>
          </ScheduleGraphEditor>
        </div>
      </section>

      <ProtocolModal schedule={current} open={protocol} currentIndex={-1} onClose={() => setProtocol(false)} />
      <StartConfirmModal
        open={starting}
        seconds={START_CONFIRM_SECONDS}
        onConfirm={onStartConfirmed}
        onCancel={() => setStarting(false)}
      />
      <Modal
        open={confirmDelete}
        title="스케줄 삭제"
        onClose={() => setConfirmDelete(false)}
        actions={
          <>
            <Button onClick={() => setConfirmDelete(false)}>취소</Button>
            <Button variant="danger" onClick={onDelete}>
              삭제
            </Button>
          </>
        }
      >
        {current?.name} 스케줄을 삭제하시겠습니까?
      </Modal>
    </div>
  )
}
