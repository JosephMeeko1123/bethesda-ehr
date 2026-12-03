import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconCheck } from '@tabler/icons-react'
import { fieldErrors, useSavePatient, type Patient, type PatientInput } from './api'
import { US_STATES } from './labels'

const EMPTY: PatientInput = {
  first_name: '',
  last_name: '',
  dob: '',
  sex: null,
  status: 'active',
  email: '',
  phone: '',
  address_line: '',
  city: '',
  state: null,
  postal_code: '',
  blood_type: null,
  allergies: [],
  conditions: [],
  last_visit: '',
}
export const FIELDS = Object.keys(EMPTY)

export const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local
/** Same calendar day 130 years ago (Feb 29 → Feb 28), matching the API. */
export const oldestDob = () => {
  const [y, m, d] = today().split('-')
  return `${Number(y) - 130}-${m}-${m === '02' && d === '29' ? '28' : d}`
}

// Same rules as the API (app/schemas.py); the API stays the source of truth.
const WORDS = /^\p{L}[\p{L}\p{M}]*(?:(?:[ '’-]|\. ?)\p{L}[\p{L}\p{M}]*)*\.?$/u
/** "YYYY-MM-DD" naming a day that exists (1951-02-30 doesn't). */
export const isRealDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}
const tagRule = (items: string[], noun: string) =>
  items.some((item) => item.length > 100) ? `Each ${noun} can be up to 100 characters` : null
const squish = (v: string | null) => (v ?? '').trim().replace(/\s+/g, ' ')
const words = (label: string, required: boolean) => (v: string | null) =>
  !squish(v)
    ? required
      ? `${label} is required`
      : null
    : WORDS.test(squish(v))
      ? null
      : "Letters only, plus spaces and - ' ."
const usPhone = (v: string | null) => {
  if (!squish(v)) return null
  const digits = v!.replace(/[^0-9]/g, '')
  return /^[0-9 ().+-]+$/.test(v!.trim()) && /^1?[2-9][0-9]{9}$/.test(digits)
    ? null
    : 'Enter a 10-digit US phone number'
}

const toInput = (patient: Patient) =>
  Object.fromEntries(
    FIELDS.map((k) => [k, patient[k as keyof PatientInput] ?? EMPTY[k as keyof PatientInput]]),
  ) as unknown as PatientInput

/** Form state for a new patient, or for editing `id` once `start(patient)` loads its values. */
export function usePatientForm(id?: number, prefill?: Partial<PatientInput>) {
  const save = useSavePatient(id)
  const form = useForm<PatientInput>({
    initialValues: { ...EMPTY, ...prefill },
    validate: {
      first_name: words('First name', true),
      last_name: words('Last name', true),
      dob: (v) =>
        !v
          ? 'Date of birth is required'
          : !isRealDate(v)
            ? `${v} isn’t a real date`
            : v > today()
              ? "Can't be in the future"
              : v < oldestDob()
                ? 'More than 130 years ago'
                : null,
      sex: (v) => (v ? null : 'Sex is required'),
      email: (v) =>
        !squish(v) || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(squish(v))
          ? null
          : 'Enter a valid email',
      phone: usPhone,
      city: words('City', false),
      state: (v) => (!v || US_STATES.includes(v) ? null : 'Choose a US state'),
      allergies: (items) => tagRule(items, 'allergy'),
      conditions: (items) => tagRule(items, 'condition'),
      postal_code: (v) =>
        !squish(v) || /^[0-9]{5}(-[0-9]{4})?$/.test(squish(v)) ? null : 'Use a 5-digit ZIP code',
      last_visit: (v, values) =>
        !v
          ? null
          : !isRealDate(v)
            ? `${v} isn’t a real date`
            : v > today()
              ? "Can't be in the future"
              : v < values.dob
                ? 'Before birth'
                : null,
    },
  })

  const submit = (onSaved: (patient: Patient) => void, onInvalid?: () => void) => () =>
    form.onSubmit(
      (values) =>
        save.mutate(
          { ...values, last_visit: values.last_visit || null },
          {
            onSuccess: (saved) => saved && onSaved(saved),
            onError: (error) => {
              form.setErrors(fieldErrors(error))
              onInvalid?.()
            },
          },
        ),
      onInvalid,
    )()

  const serverErrors = fieldErrors(save.error)
  const unplaced = Object.entries(serverErrors).filter(([field]) => !FIELDS.includes(field))
  const saveError = !save.isError
    ? null
    : unplaced.length
      ? unplaced.map(([, message]) => message).join(' ')
      : Object.keys(serverErrors).length
        ? null
        : 'Couldn’t save. Your changes are still here; try again.'

  const start = (patient: Patient) => {
    const values = toInput(patient)
    form.setInitialValues(values) // the saved values, e.g. what a date picker falls back to
    form.setValues(values)
    form.clearErrors()
    save.reset()
  }

  return { form, save, submit, saveError, start }
}

export type PatientFormApi = ReturnType<typeof usePatientForm>['form']

export const notifySaved = (message: string) =>
  notifications.show({ message, color: 'teal', icon: <IconCheck size={16} />, autoClose: 3000 })
