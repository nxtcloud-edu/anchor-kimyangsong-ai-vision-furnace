import { useState } from 'react'
import type { Schedule } from '../../api/types'

/** Fields the schedule forms edit. `favorite` is never part of a draft: the star saves on its own. */
export type DraftPatch = Partial<Pick<Schedule, 'name' | 'folder' | 'stages'>>

/**
 * Local, unsaved edits of one schedule, kept as a patch over the server copy (so a star toggled
 * meanwhile is not overwritten on save). The patch belongs to the schedule id it was started from;
 * selecting another schedule (or `reset`) drops it.
 */
export function useScheduleDraft(schedule: Schedule | undefined) {
  const [draft, setDraft] = useState<{ id: Schedule['id']; patch: DraftPatch } | null>(null)
  const patch = draft && schedule && draft.id === schedule.id ? draft.patch : null
  const current = schedule && patch ? { ...schedule, ...patch } : schedule
  return {
    current,
    dirty: patch !== null,
    edit: (next: DraftPatch) => schedule && setDraft({ id: schedule.id, patch: { ...patch, ...next } }),
    reset: () => setDraft(null),
  }
}
