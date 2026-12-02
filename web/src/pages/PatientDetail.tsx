import {
  Alert,
  Button,
  FocusTrap,
  ThemeIcon,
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
import {
  IconAlertTriangle,
  IconArchive,
  IconId,
  IconNotes,
  IconPencil,
  IconRotate,
  IconStethoscope,
  IconUser,
} from '@tabler/icons-react'
import { useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  ApiError,
  useArchivePatient,
  useNotes,
  usePatient,
  useRestorePatient,
  type Patient,
} from '../api'
import { PatientForm } from '../components/PatientForm'
import { NotesPanel } from '../components/NotesPanel'
import { ageFrom, formatDate, formatInstantDate } from '../format'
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
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <ThemeIcon size={44} radius="xl" variant="light" aria-hidden visibleFrom="sm">
        <IconUser size={24} />
      </ThemeIcon>
      <div>
        <Group gap="xs" wrap="nowrap" align="center">
          <Title order={3} c="bethesda.9" lh={1.2}>
            {patient.first_name} {patient.last_name}
          </Title>
          <Badge
            color={statusMeta(patient.status).color}
            variant="filled"
            size="sm"
            style={{ flexShrink: 0 }}
          >
            {statusMeta(patient.status).label}
          </Badge>
          {patient.archived_at && (
            <Badge color="gray.7" variant="outline" size="sm" style={{ flexShrink: 0 }}>
              Archived
            </Badge>
          )}
        </Group>
        <Text size="sm" c="dimmed">
          {sexMeta(patient.sex).label} · {formatDate(patient.dob)} · {ageFrom(patient.dob)} yrs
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
        <NotesPanel
          patientId={patient.id}
          inputRef={noteInput}
          readOnly={Boolean(patient.archived_at) || patient.status === 'deceased'}
        />
      </Tabs.Panel>
    </Tabs>
  )
}

/** Archive/restore sit in the footer, away from Edit and Close, so they're hard to hit by accident. */
function ChartFooter({ patient }: { patient: Patient }) {
  const [confirming, setConfirming] = useState(false)
  const archive = useArchivePatient(patient.id)
  const restore = useRestorePatient(patient.id)
  const failed = archive.isError || restore.isError

  return (
    <Group
      justify="space-between"
      gap="xs"
      pt="sm"
      mt="md"
      style={{ borderTop: '1px solid var(--mantine-color-gray-2)' }}
    >
      <Text size="xs" c={failed ? 'heart.8' : 'dimmed'}>
        {failed
          ? 'That didn’t go through. Check the connection and try again.'
          : patient.archived_at
            ? `Archived ${formatInstantDate(patient.archived_at)}. Hidden from the list; chart and notes are kept.`
            : confirming
              ? `Archive ${patient.first_name}? Hidden from the list; can be restored.`
              : ''}
      </Text>
      {patient.archived_at ? (
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRotate size={14} />}
          loading={restore.isPending}
          onClick={() => restore.mutate()}
        >
          {restore.isError ? 'Retry' : 'Restore'}
        </Button>
      ) : confirming ? (
        <Group gap={4}>
          <Button size="xs" variant="default" onClick={() => setConfirming(false)}>
            Keep
          </Button>
          <Button
            size="xs"
            color="dark"
            loading={archive.isPending}
            onClick={() => archive.mutate()}
          >
            {archive.isError ? 'Retry' : 'Archive'}
          </Button>
        </Group>
      ) : (
        <Button
          size="xs"
          variant="default"
          leftSection={<IconArchive size={14} />}
          onClick={() => setConfirming(true)}
        >
          Archive
        </Button>
      )}
    </Group>
  )
}

export function PatientDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const mobile = useMediaQuery('(max-width: 48em)')
  const [editing, setEditing] = useState(false)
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
      title={
        data ? (
          <Group justify="space-between" wrap="nowrap" gap="xs" align="flex-start">
            <ChartTitle patient={data} />
            {!editing && !data.archived_at && (
              <Button
                size="xs"
                variant="default"
                mr="md"
                leftSection={<IconPencil size={14} />}
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
            )}
          </Group>
        ) : (
          'Patient chart'
        )
      }
      styles={{ header: { alignItems: 'flex-start' }, title: { flex: 1 } }}
      closeButtonProps={{ 'aria-label': 'Close patient chart', title: 'Close (Esc)' }}
      closeOnEscape={!editing}
    >
      <FocusTrap.InitialFocus />
      {isPending ? (
        <Center p="xl">
          <Loader />
        </Center>
      ) : error ? (
        <Alert color={error instanceof ApiError && error.status === 404 ? 'gray' : 'heart'}>
          {error instanceof ApiError && error.status === 404
            ? 'This patient doesn’t exist.'
            : 'Couldn’t load this patient. Try again in a moment.'}
        </Alert>
      ) : editing ? (
        <PatientForm
          patient={data}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Stack gap="sm">
          <ClinicalStrip patient={data} />
          <ChartTabs patient={data} />
          <ChartFooter patient={data} />
        </Stack>
      )}
    </Modal>
  )
}
