import type { Sex, Status } from './api'

export const STATUSES: { value: Status; label: string; color: string }[] = [
  { value: 'active', label: 'Active', color: 'teal' },
  { value: 'critical', label: 'Critical', color: 'heart' },
  { value: 'inactive', label: 'Inactive', color: 'gray' },
]

export const statusMeta = (status: Status) => STATUSES.find((s) => s.value === status)!

export const SEXES: { value: Sex; label: string; short: string }[] = [
  { value: 'female', label: 'Female', short: 'F' },
  { value: 'male', label: 'Male', short: 'M' },
  { value: 'other', label: 'Other', short: 'X' },
  { value: 'unknown', label: 'Unknown', short: '—' },
]

export const sexMeta = (sex: Sex) => SEXES.find((s) => s.value === sex)!
