import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export type Status = 'active' | 'critical' | 'inactive'
export type Sex = 'female' | 'male' | 'other' | 'unknown'
export type Sort = 'name' | 'dob' | 'last_visit' | 'status'
export type Order = 'asc' | 'desc'

export interface Note {
  id: number
  patient_id: number
  taken_at: string
  body: string
  created_at: string
  archived_at: string | null
}

export interface PatientRow {
  id: number
  first_name: string
  last_name: string
  dob: string
  sex: Sex
  last_visit: string | null
  status: Status
  note_match: Note | null
}

export interface Patient extends Omit<PatientRow, 'note_match'> {
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  blood_type: string | null
  allergies: string[]
  conditions: string[]
  created_at: string
  updated_at: string
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface PatientQuery {
  q: string
  status: Status | ''
  sort: Sort | ''
  order: Order | ''
  page: number
}

export const PAGE_SIZE = 20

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

export function usePatients(query: PatientQuery) {
  const params = new URLSearchParams({ page_size: String(PAGE_SIZE) })
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, String(value))
  return useQuery({
    queryKey: ['patients', query],
    queryFn: ({ signal }) => request<Page<PatientRow>>(`/patients?${params}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function usePatient(id: number) {
  return useQuery({
    queryKey: ['patient', id],
    queryFn: ({ signal }) => request<Patient>(`/patients/${id}`, { signal }),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  })
}

export function useNotes(patientId: number, includeArchived = false) {
  return useQuery({
    queryKey: ['notes', patientId, includeArchived],
    queryFn: ({ signal }) =>
      request<Note[]>(`/patients/${patientId}/notes?include_archived=${includeArchived}`, {
        signal,
      }),
  })
}

function useNoteMutation<T>(patientId: number, mutationFn: (input: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['notes', patientId] }),
        client.invalidateQueries({ queryKey: ['patients'] }),
      ]),
  })
}

export function useAddNote(patientId: number) {
  return useNoteMutation(patientId, (note: { taken_at: string; body: string }) =>
    request<Note>(`/patients/${patientId}/notes`, { method: 'POST', body: JSON.stringify(note) }),
  )
}

export function useArchiveNote(patientId: number) {
  return useNoteMutation(patientId, (noteId: number) =>
    request<void>(`/patients/${patientId}/notes/${noteId}`, { method: 'DELETE' }),
  )
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  const detail = (error.body as { detail?: { loc: (string | number)[]; msg: string }[] })?.detail
  return Object.fromEntries(
    (detail ?? []).map((d) => [String(d.loc.at(-1)), d.msg.replace(/^Value error, /, '')]),
  )
}
