import type { Status } from './api'

export const STATUSES: { value: Status; label: string; color: string }[] = [
  { value: 'active', label: 'Active', color: 'teal' },
  { value: 'critical', label: 'Critical', color: 'heart' },
  { value: 'inactive', label: 'Inactive', color: 'gray' },
]

export const statusMeta = (status: Status) => STATUSES.find((s) => s.value === status)!
