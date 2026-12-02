import {
  Alert,
  Avatar,
  Badge,
  Center,
  Group,
  Loader,
  Modal,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Tooltip,
  Title,
} from '@mantine/core'
import { useHotkeys, useMediaQuery } from '@mantine/hooks'
import { IconAlertTriangle, IconId, IconNotes, IconStethoscope } from '@tabler/icons-react'
import { useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError, useNotes, usePatient, type Patient } from '../api'
import { NotesPanel } from '../components/NotesPanel'
import { ageFrom, formatDate } from '../format'
import { sexMeta, statusMeta } from '../labels'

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

function ChartTitle({ patient }: { patient: Patient }) {
  return (
    <Group gap="sm" wrap="nowrap">
      <Avatar size={44} radius="xl" color="bethesda" variant="light" aria-hidden>
        {patient.first_name[0]}
        {patient.last_name[0]}
      </Avatar>
      <div>
        <Group gap="xs">
          <Title order={3} c="bethesda.9">
            {patient.first_name} {patient.last_name}
          </Title>
          <Badge color={statusMeta(patient.status).color} variant="filled" size="sm">
            {statusMeta(patient.status).label}
          </Badge>
        </Group>
        <Text size="sm" c="dimmed">
          {formatDate(patient.dob)} · {ageFrom(patient.dob)} yrs · {sexMeta(patient.sex).label}
        </Text>
      </div>
    </Group>
  )
}

/** Allergies and conditions stay visible on every tab, side by side, with distinct styles. */
function ClinicalStrip({ patient }: { patient: Patient }) {
  const hasAllergies = patient.allergies.length > 0
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
      <Group gap={6} align="center" wrap="wrap">
        <Group gap={4} wrap="nowrap">
          <IconAlertTriangle
            size={16}
            color={`var(--mantine-color-${hasAllergies ? 'heart-8' : 'gray-5'})`}
          />
          <Text size="xs" fw={700} tt="uppercase" c={hasAllergies ? 'heart.8' : 'dimmed'}>
            Allergies
          </Text>
        </Group>
        {hasAllergies ? (
          patient.allergies.map((a) => (
            <Badge key={a} color="heart.8" variant="outline" tt="none" size="md">
              {a}
            </Badge>
          ))
        ) : (
          <Text size="sm" c="dimmed">
            None recorded
          </Text>
        )}
      </Group>
      <Group gap={6} align="center" wrap="wrap">
        <Group gap={4} wrap="nowrap">
          <IconStethoscope size={16} color="var(--mantine-color-bethesda-7)" />
          <Text size="xs" fw={700} tt="uppercase" c="bethesda.7">
            Conditions
          </Text>
        </Group>
        {patient.conditions.length ? (
          patient.conditions.map((c) => (
            <Text key={c} size="sm" px={8} py={1} bg="gray.1" style={{ borderRadius: 6 }}>
              {c}
            </Text>
          ))
        ) : (
          <Text size="sm" c="dimmed">
            None recorded
          </Text>
        )}
      </Group>
    </SimpleGrid>
  )
}

function Overview({ patient }: { patient: Patient }) {
  const address = [
    patient.address_line,
    patient.city,
    [patient.state, patient.postal_code].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
      <Field label="Phone">{patient.phone}</Field>
      <Field label="Email">{patient.email}</Field>
      <Field label="Address">{address}</Field>
      <Field label="Blood type">{patient.blood_type ?? 'Unknown'}</Field>
      <Field label="Last visit">
        {patient.last_visit ? formatDate(patient.last_visit) : 'No visits yet'}
      </Field>
      <Field label="Sex">{sexMeta(patient.sex).label}</Field>
    </SimpleGrid>
  )
}

function ChartTabs({ patient }: { patient: Patient }) {
  const [tab, setTab] = useState<string | null>('overview')
  const noteInput = useRef<HTMLTextAreaElement>(null)
  const { data: notes } = useNotes(patient.id)

  useHotkeys([
    ['o', () => setTab('overview')],
    [
      'n',
      () => {
        setTab('notes')
        requestAnimationFrame(() => noteInput.current?.focus())
      },
    ],
  ])

  return (
    <Tabs value={tab} onChange={setTab}>
      <Tabs.List>
        <Tooltip label="Overview (O)" openDelay={400}>
          <Tabs.Tab value="overview" leftSection={<IconId size={16} />}>
            Overview
          </Tabs.Tab>
        </Tooltip>
        <Tooltip label="Notes (N)" openDelay={400}>
          <Tabs.Tab
            value="notes"
            leftSection={<IconNotes size={16} />}
            rightSection={
              <Badge size="xs" variant="light" circle>
                {notes?.length ?? '·'}
              </Badge>
            }
          >
            Notes
          </Tabs.Tab>
        </Tooltip>
      </Tabs.List>
      <Tabs.Panel value="overview" pt="lg">
        <Overview patient={patient} />
      </Tabs.Panel>
      <Tabs.Panel value="notes" pt="lg">
        <NotesPanel patientId={patient.id} inputRef={noteInput} />
      </Tabs.Panel>
    </Tabs>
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
      radius="md"
      title={data ? <ChartTitle patient={data} /> : 'Patient chart'}
      closeButtonProps={{ 'aria-label': 'Close patient chart', title: 'Close (Esc)' }}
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
        <Stack gap="sm">
          <ClinicalStrip patient={data} />
          <ChartTabs patient={data} />
        </Stack>
      )}
    </Modal>
  )
}
