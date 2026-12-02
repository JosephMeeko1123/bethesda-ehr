import { keepPreviousData, useQuery } from '@tanstack/react-query'

export type Status = 'active' | 'critical' | 'inactive'

export interface PatientRow {
  id: number
  first_name: string
  last_name: string
  dob: string
  last_visit: string | null
  status: Status
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export class ApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, body: unknown) {
    super(`Request failed with ${status}`)
    this.status = status
    this.body = body
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
  return (res.status === 204 ? undefined : await res.json()) as T
}

export interface PatientQuery {
  page: number
  page_size: number
}

export function usePatients(query: PatientQuery) {
  const params = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]))
  return useQuery({
    queryKey: ['patients', query],
    queryFn: ({ signal }) => request<Page<PatientRow>>(`/patients?${params}`, { signal }),
    placeholderData: keepPreviousData,
  })
}
