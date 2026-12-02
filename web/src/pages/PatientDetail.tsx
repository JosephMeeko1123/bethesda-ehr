import {
  Alert,
  Badge,
  Center,
  Group,
  Loader,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError, usePatient, type Patient } from '../api'
import { ageFrom, formatDate } from '../format'
import { statusMeta } from '../status'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed" fw={600} tt="uppercase">
        {label}
      </Text>
      <Text size="sm">{children || '—'}</Text>
    </div>
  )
}

function Chips({ items, color, empty }: { items: string[]; color: string; empty: string }) {
  if (!items.length) return <Text size="sm">{empty}</Text>
  return (
    <Group gap={6}>
      {items.map((item) => (
        <Badge key={item} color={color} variant="light" tt="none">
          {item}
        </Badge>
      ))}
    </Group>
  )
}

function Profile({ patient }: { patient: Patient }) {
  const address = [
    patient.address_line,
    patient.city,
    [patient.state, patient.postal_code].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={2} c="bethesda.9">
            {patient.first_name} {patient.last_name}
          </Title>
          <Text c="dimmed">
            {formatDate(patient.dob)} · {ageFrom(patient.dob)} yrs
          </Text>
        </div>
        <Badge size="lg" color={statusMeta(patient.status).color} variant="light">
          {statusMeta(patient.status).label}
        </Badge>
      </Group>

      {patient.allergies.length ? (
        <Alert color="heart.8" variant="filled" title="Allergies">
          <Text fw={600} size="sm" c="white">
            {patient.allergies.join(' · ')}
          </Text>
        </Alert>
      ) : (
        <Alert color="gray" variant="light" title="No allergies recorded" />
      )}

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
        <Field label="Phone">{patient.phone}</Field>
        <Field label="Email">{patient.email}</Field>
        <Field label="Address">{address}</Field>
        <Field label="Blood type">{patient.blood_type ?? 'Unknown'}</Field>
        <Field label="Last visit">
          {patient.last_visit ? formatDate(patient.last_visit) : 'No visits yet'}
        </Field>
      </SimpleGrid>

      <div>
        <Text size="xs" c="dimmed" fw={600} tt="uppercase" mb={6}>
          Conditions
        </Text>
        <Chips items={patient.conditions} color="bethesda" empty="None recorded" />
      </div>
    </Stack>
  )
}

export function PatientDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const mobile = useMediaQuery('(max-width: 48em)')
  const { data, isPending, error } = usePatient(Number(id))
  const close = () =>
    state?.fromList
      ? navigate(-1)
      : navigate({ pathname: '/patients', search: params.toString() }, { replace: true })

  return (
    <Modal
      opened
      onClose={close}
      size="xl"
      fullScreen={mobile}
      title="Patient chart"
      radius="md"
      closeButtonProps={{ 'aria-label': 'Close patient chart' }}
    >
      {isPending ? (
        <Center p="xl">
          <Loader />
        </Center>
      ) : error ? (
        <Alert color={error instanceof ApiError && error.status === 404 ? 'gray' : 'heart'}>
          {error instanceof ApiError && error.status === 404
            ? 'This patient doesn’t exist or was removed.'
            : 'Couldn’t load this patient. Try again in a moment.'}
        </Alert>
      ) : (
        <Profile patient={data} />
      )}
    </Modal>
  )
}
