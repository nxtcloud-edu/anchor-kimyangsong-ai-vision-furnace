import { useState } from 'react'
import type { Schedule } from '../../api/types'

/**
 * Local, unsaved edits of one schedule. The draft belongs to the schedule id it was started from;
 * selecting another schedule (or `reset`) drops it and the server copy shows again.
 */
export function useScheduleDraft(schedule: Schedule | undefined) {
  const [draft, setDraft] = useState<Schedule | null>(null)
  const own = draft && schedule && draft.id === schedule.id ? draft : null
  const current = own ?? schedule
  return {
    current,
    dirty: own !== null,
    edit: (patch: Partial<Schedule>) => current && setDraft({ ...current, ...patch }),
    reset: () => setDraft(null),
  }
}
