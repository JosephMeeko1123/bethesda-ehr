import type { Sex, Status } from './api'

/** Status is the patient's standing with the practice. Archiving is separate: see ARCHIVED_HELP. */
export const STATUSES: { value: Status; label: string; color: string; help: string }[] = [
  { value: 'active', label: 'Active', color: 'teal', help: 'A current patient of this practice.' },
  {
    value: 'inactive',
    label: 'Inactive',
    color: 'yellow',
    help: 'No longer seen here (moved, transferred or not seen in 3 years). Still listed so the chart is easy to find.',
  },
  {
    value: 'deceased',
    label: 'Deceased',
    color: 'heart',
    help: 'The patient has died. The chart is read-only.',
  },
]

export const ARCHIVED_HELP =
  'Archived is not a status: it hides a chart from the list, for example a duplicate or a chart made by mistake. It can be restored.'

export const statusMeta = (status: Status) => STATUSES.find((s) => s.value === status)!

export const SEXES: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
]

/** Older records may have no sex recorded. */
export const sexLabel = (sex: Sex | null) =>
  SEXES.find((s) => s.value === sex)?.label ?? 'Not recorded'

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export const US_STATES =
  'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI'.split(
    ' ',
  )

/** The modifier key for shortcuts like ⌘/Ctrl + Enter, by platform. */
export const MOD = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
