import { create } from 'zustand'

type SelectionState = {
  /** Schedule picked on the schedule screen; home starts this one when idle. */
  selectedScheduleId: number | null
  selectSchedule: (id: number | null) => void
}

export const useSelection = create<SelectionState>()((set) => ({
  selectedScheduleId: null,
  selectSchedule: (selectedScheduleId) => set({ selectedScheduleId }),
}))
