import {
  Alert,
  Button,
  Divider,
  Group,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  TagsInput,
  Text,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { fieldErrors, useSavePatient, type Patient, type PatientInput } from '../api'
import { SEXES, STATUSES } from '../labels'

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const today = () => new Date().toISOString().slice(0, 10)

const EMPTY: PatientInput = {
  first_name: '',
  last_name: '',
  dob: '',
  sex: 'unknown',
  status: 'active',
  email: '',
  phone: '',
  address_line: '',
  city: '',
  state: '',
  postal_code: '',
  blood_type: null,
  allergies: [],
  conditions: [],
  last_visit: '',
}

/** Client rules mirror the API's validation; the API stays the source of truth. */
const required = (label: string) => (v: string) => (v.trim() ? null : `${label} is required`)
const pattern = (regex: RegExp, message: string) => (v: string | null) =>
  !v || regex.test(v.trim()) ? null : message

export function PatientForm({
  patient,
  onSaved,
  onCancel,
}: {
  patient?: Patient
  onSaved: (patient: Patient) => void
  onCancel: () => void
}) {
  const save = useSavePatient(patient?.id)
  const form = useForm<PatientInput>({
    initialValues: patient
      ? (Object.fromEntries(
          Object.keys(EMPTY).map((k) => [
            k,
            patient[k as keyof PatientInput] ?? EMPTY[k as keyof PatientInput],
          ]),
        ) as unknown as PatientInput)
      : EMPTY,
    validate: {
      first_name: required('First name'),
      last_name: required('Last name'),
      dob: (v) =>
        !v ? 'Date of birth is required' : v > today() ? "Can't be in the future" : null,
      email: pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email'),
      phone: (v) => {
        const digits = (v ?? '').replace(/\D/g, '').length
        return !v || (digits >= 7 && digits <= 15) ? null : 'Phone needs 7 to 15 digits'
      },
      state: pattern(/^[A-Za-z]{2}$/, 'Use a 2-letter state code'),
      postal_code: pattern(/^\d{5}(-\d{4})?$/, 'Use a 5-digit ZIP code'),
      last_visit: (v, values) =>
        !v
          ? null
          : v > today()
            ? "Can't be in the future"
            : v < values.dob
              ? 'Before date of birth'
              : null,
    },
  })

  const serverErrors = fieldErrors(save.error)
  const unplaced = Object.entries(serverErrors).filter(([field]) => !(field in EMPTY))
  const submit = form.onSubmit((values) =>
    save.mutate(
      { ...values, last_visit: values.last_visit || null },
      {
        onSuccess: (saved) => saved && onSaved(saved),
        onError: (error) => form.setErrors(fieldErrors(error)),
      },
    ),
  )

  return (
    <form
      onSubmit={submit}
      noValidate
      onKeyDown={(e) =>
        e.key === 'Enter' && e.target instanceof HTMLInputElement && e.preventDefault()
      }
    >
      <Stack gap="md">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label="First name"
            withAsterisk
            data-autofocus
            {...form.getInputProps('first_name')}
          />
          <TextInput label="Last name" withAsterisk {...form.getInputProps('last_name')} />
          <TextInput
            label="Date of birth"
            type="date"
            max={today()}
            withAsterisk
            {...form.getInputProps('dob')}
          />
          <Select
            label="Sex"
            data={SEXES.map((s) => ({ value: s.value, label: s.label }))}
            allowDeselect={false}
            {...form.getInputProps('sex')}
          />
        </SimpleGrid>
        <div>
          <Text size="sm" fw={500} mb={4}>
            Status
          </Text>
          <SegmentedControl
            fullWidth
            data={STATUSES.map((s) => ({ value: s.value, label: s.label }))}
            color={STATUSES.find((s) => s.value === form.values.status)?.color}
            {...form.getInputProps('status')}
          />
        </div>

        <Divider label="Contact" labelPosition="left" />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label="Phone"
            type="tel"
            placeholder="(541) 555-0100"
            {...form.getInputProps('phone')}
          />
          <TextInput label="Email" type="email" {...form.getInputProps('email')} />
        </SimpleGrid>
        <TextInput label="Street address" {...form.getInputProps('address_line')} />
        <SimpleGrid cols={{ base: 1, xs: 3 }}>
          <TextInput label="City" {...form.getInputProps('city')} />
          <TextInput
            label="State"
            maxLength={2}
            placeholder="OR"
            {...form.getInputProps('state')}
          />
          <TextInput label="ZIP" placeholder="97386" {...form.getInputProps('postal_code')} />
        </SimpleGrid>

        <Divider label="Clinical" labelPosition="left" />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            label="Blood type"
            placeholder="Unknown"
            data={BLOOD_TYPES}
            clearable
            {...form.getInputProps('blood_type')}
          />
          <TextInput
            label="Last visit"
            type="date"
            max={today()}
            {...form.getInputProps('last_visit')}
          />
        </SimpleGrid>
        <TagsInput
          label="Allergies"
          placeholder="Type and press Enter"
          clearable
          {...form.getInputProps('allergies')}
        />
        <TagsInput
          label="Conditions"
          placeholder="Type and press Enter"
          clearable
          {...form.getInputProps('conditions')}
        />

        {save.isError && (unplaced.length > 0 || !Object.keys(serverErrors).length) && (
          <Alert color="heart" variant="light">
            {unplaced.length
              ? unplaced.map(([, message]) => message).join(' ')
              : 'Couldn’t save. Your changes are still here; try again.'}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {patient ? 'Save changes' : 'Add patient'}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
