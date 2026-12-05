import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export type Status = 'active' | 'inactive' | 'deceased'
export type Sex = 'female' | 'male'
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

export interface PatientInput {
  first_name: string
  last_name: string
  dob: string
  sex: Sex | null
  status: Status
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  blood_type: string | null
  allergies: string[]
  conditions: string[]
  last_visit: string | null
}

export interface Patient extends PatientInput {
  id: number
  created_at: string
  updated_at: string
  archived_at: string | null
}

export interface PatientRow extends Patient {
  note_match: Note | null
}

export interface Summary {
  patient_id: number
  note_count: number
  notes_sent: number
  last_note_at: string | null
  narrative: string
  source: 'ai' | 'template'
  model: string | null
  fallback_reason: 'no_key' | 'unavailable' | 'incomplete' | null
}

export interface PatientBrief {
  id: number
  first_name: string
  last_name: string
  sex: Sex | null
  status: Status
  last_visit: string | null
}

export interface Tally {
  label: string
  count: number
}

export interface Profile {
  total: number
  ages: Tally[]
  sexes: Tally[]
  blood_types: Tally[]
  allergies: Tally[]
  conditions: Tally[]
  places: { city: string; state: string | null; count: number }[]
}

export interface Briefing {
  text: string
  source: 'ai' | 'template'
  model: string | null
  fallback_reason: 'no_key' | 'unavailable' | 'incomplete' | null
}

export interface DashboardData {
  counts: Record<Status | 'archived', number>
  recent_notes: { note: Note; patient: PatientBrief }[]
  due_count: number
  due: PatientBrief[]
  new_count: number
  new: PatientBrief[]
  profile: Profile
  generated_at: string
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
  archived: boolean
  visit: '' | 'overdue' | 'new'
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

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => request<DashboardData>('/dashboard', { signal }),
  })
}

export function useBriefing() {
  return useQuery({
    queryKey: ['briefing'],
    queryFn: ({ signal }) => request<Briefing>('/dashboard/briefing', { signal }),
    staleTime: Infinity, // refetched when patients or notes change (see the mutations below)
  })
}

export function useSummary(patientId: number) {
  return useQuery({
    queryKey: ['summary', patientId],
    queryFn: ({ signal }) => request<Summary>(`/patients/${patientId}/summary`, { signal }),
    staleTime: Infinity, // refetched when the chart changes (see the mutations below)
  })
}

function useNoteMutation<T>(patientId: number, mutationFn: (input: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['notes', patientId] }),
        client.invalidateQueries({ queryKey: ['summary', patientId] }),
        client.invalidateQueries({ queryKey: ['dashboard'] }),
        client.invalidateQueries({ queryKey: ['briefing'] }),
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

/** Map a 422 to form fields. A nested error (e.g. allergies item 0) goes on its owning field. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  const detail = (error.body as { detail?: { loc: (string | number)[]; msg: string }[] })?.detail
  const errors: Record<string, string> = {}
  for (const { loc, msg } of detail ?? []) {
    const [, field = 'form', item] = loc
    const message = msg.replace(/^Value error, /, '')
    errors[String(field)] ??= typeof item === 'number' ? `Item ${item + 1}: ${message}` : message
  }
  return errors
}

function usePatientMutation<T>(mutationFn: (input: T) => Promise<Patient | void>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      client.invalidateQueries({
        predicate: (q) =>
          ['patients', 'patient', 'summary', 'dashboard', 'briefing'].includes(
            q.queryKey[0] as string,
          ),
      }),
  })
}

export function useSavePatient(id?: number) {
  return usePatientMutation((input: PatientInput) =>
    request<Patient>(id ? `/patients/${id}` : '/patients', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export function useArchivePatient(id: number) {
  return usePatientMutation(() => request<void>(`/patients/${id}`, { method: 'DELETE' }))
}

export function useRestorePatient(id: number) {
  return usePatientMutation(() => request<Patient>(`/patients/${id}/restore`, { method: 'POST' }))
}
