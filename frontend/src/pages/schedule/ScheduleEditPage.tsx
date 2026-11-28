import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../../api/errors'
import { SCHEDULES_KEY, scheduleApi, useSchedules } from '../../api/schedules'
import type { Schedule, Stage } from '../../api/types'
import { Button } from '../../components/Button'
import { toast } from '../../components/Toast'
import { NEW_SCHEDULE_STAGES, STAGE_TABS, stageIndexForTab, validateStages, type StageTab } from '../../domain/stages'
import { SettingsLayout } from '../../layout/SettingsLayout'
import { useSelection } from '../../store/selection'
import { NumField } from './NumField'
import { PickerModal } from './PickerModal'
import { useScheduleDraft } from './useScheduleDraft'
import './ScheduleEditPage.css'

const SUBTITLE = '소성 단계와 목표 온도를 순서대로 설정합니다.'
const HINT = '단계를 선택한 뒤 값을 입력하세요.'
const NEW_SCHEDULE: Schedule = { id: null, name: '새 스케줄', folder: '', favorite: false, stages: NEW_SCHEDULE_STAGES }

const folderLabel = (folder: string) => `내부 저장소 / ${folder || '스케줄'}`
const hasRate = (s: Stage | undefined) => s?.kind === 'heat' || s?.kind === 'cool'

/** 스케줄 수정 (ref 005, /schedule/:id/edit) and 스케줄 추가 (ref 006, /schedule/new). */
export function ScheduleEditPage() {
  const { id } = useParams()
  const isNew = id === undefined
  const navigate = useNavigate()
  const qc = useQueryClient()
  const selectSchedule = useSelection((s) => s.selectSchedule)
  const { data: schedules = [] } = useSchedules()

  const loaded = isNew ? NEW_SCHEDULE : schedules.find((s) => String(s.id) === id)
  const { current, edit, reset } = useScheduleDraft(loaded)
  const [tab, setTab] = useState<StageTab>('시작')
  const [resetCount, setResetCount] = useState(0)
  const [picker, setPicker] = useState(false)

  const stages = current?.stages ?? []
  const index = stageIndexForTab(stages, tab)
  const stage = index >= 0 ? stages[index] : undefined
  const error = current ? validateStages(stages) : null
  const close = () => navigate('/schedule')

  const setStage = (patch: Partial<Stage>) => {
    if (index < 0) return
    edit({ stages: stages.map((s, i) => (i === index ? { ...s, ...patch } : s)) })
  }

  const revert = () => {
    reset()
    setResetCount((n) => n + 1)
  }

  const save = async () => {
    if (!current) return
    try {
      if (isNew) {
        const created = await scheduleApi.create(current)
        await qc.invalidateQueries({ queryKey: SCHEDULES_KEY })
        toast('스케줄을 저장했습니다', 'success')
        selectSchedule(created.id ?? null)
        navigate('/schedule')
      } else {
        await scheduleApi.update({ ...current, id: current.id! })
        await qc.invalidateQueries({ queryKey: SCHEDULES_KEY })
        reset()
        toast('스케줄을 저장했습니다', 'success')
      }
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const folders = ['', ...new Set(schedules.map((s) => s.folder).filter(Boolean))]
  const fieldKey = `${tab}-${resetCount}-${current?.id ?? 'new'}`

  return (
    <SettingsLayout title={isNew ? '스케줄 추가' : '스케줄 수정'} subtitle={SUBTITLE} onClose={close}>
      <div className="sedit">
        {isNew ? (
          <>
            <div className="sedit-top">
              <span className="sedit-top__label">저장 폴더</span>
              <input className="sedit-input sedit-input--short" readOnly value={folderLabel(current?.folder ?? '')} aria-label="저장 폴더" />
            </div>
            <Button className="sedit-pick" onClick={() => setPicker(true)}>
              폴더 선택
            </Button>
            <label className="sedit-top sedit-top--name">
              <span className="sedit-top__label">스케줄 이름</span>
              <input
                className="sedit-input sedit-input--name"
                value={current?.name ?? ''}
                onChange={(e) => edit({ name: e.target.value })}
              />
            </label>
          </>
        ) : (
          <>
            <label className="sedit-top">
              <span className="sedit-top__label">수정할 스케줄</span>
              <input
                className="sedit-input sedit-input--short"
                value={current?.name ?? ''}
                disabled={!current}
                onChange={(e) => edit({ name: e.target.value })}
              />
            </label>
            <Button className="sedit-pick" onClick={() => setPicker(true)}>
              스케줄 선택
            </Button>
          </>
        )}

        <div className="sedit-tabs" role="tablist">
          {STAGE_TABS.map((t) => {
            const exists = stageIndexForTab(stages, t) >= 0
            return (
              <button
                key={t}
                type="button"
                role="tab"
                className="sedit-tab"
                aria-selected={t === tab}
                disabled={!exists}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            )
          })}
        </div>

        <div className="sedit-fields">
          <div className="sedit-card sedit-card--stage">
            <span className="sedit-card__label">선택 단계</span>
            <div className="sedit-card__value sedit-card__value--static">{stage ? tab : '–'}</div>
          </div>
          <div className={`sedit-card${stage ? '' : ' sedit-card--off'}`}>
            <span className="sedit-card__label">
              {isNew ? (
                '목표 온도 (최대 1,560°C)'
              ) : (
                <>
                  목표 온도 <small>(≤ 1,560°C)</small>
                </>
              )}
            </span>
            <NumField
              key={`t-${fieldKey}`}
              label="목표 온도"
              value={stage?.target_c ?? 0}
              disabled={!stage}
              onChange={(v) => setStage({ target_c: v })}
            />
          </div>
          <div className={`sedit-card${hasRate(stage) ? '' : ' sedit-card--off'}`}>
            <span className="sedit-card__label">상승·하강 속도 (°C/분)</span>
            <NumField
              key={`r-${fieldKey}`}
              label="상승·하강 속도"
              value={hasRate(stage) ? (stage!.rate_c_per_min ?? 0) : 0}
              disabled={!hasRate(stage)}
              onChange={(v) => setStage({ rate_c_per_min: v })}
            />
          </div>
          <div className={`sedit-card${stage ? '' : ' sedit-card--off'}`}>
            <span className="sedit-card__label">유지 시간 (분)</span>
            <NumField
              key={`h-${fieldKey}`}
              label="유지 시간"
              value={stage?.hold_min ?? 0}
              disabled={!stage}
              onChange={(v) => setStage({ hold_min: v })}
            />
          </div>
        </div>

        <p className={`sedit-hint${error ? ' sedit-hint--error' : ''}`} role={error ? 'alert' : undefined}>
          {error ?? HINT}
        </p>
        <Button className="sedit-btn sedit-btn--revert" onClick={revert}>
          {isNew ? '초기화' : '변경 취소'}
        </Button>
        <Button variant="primary" className="sedit-btn sedit-btn--save" disabled={!current || error !== null} onClick={save}>
          스케줄 저장
        </Button>
      </div>

      {isNew ? (
        <PickerModal
          open={picker}
          title="폴더 선택"
          options={folders.map((f) => ({ key: f, label: folderLabel(f) }))}
          selectedKey={current?.folder ?? ''}
          onPick={(f) => {
            edit({ folder: f })
            setPicker(false)
          }}
          onClose={() => setPicker(false)}
        />
      ) : (
        <PickerModal
          open={picker}
          title="스케줄 선택"
          options={schedules.map((s) => ({ key: String(s.id), label: s.name }))}
          selectedKey={id}
          onPick={(k) => {
            setPicker(false)
            setTab('시작')
            navigate(`/schedule/${k}/edit`)
          }}
          onClose={() => setPicker(false)}
        />
      )}
    </SettingsLayout>
  )
}
