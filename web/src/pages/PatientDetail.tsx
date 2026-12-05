import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Center,
  FocusTrap,
  Group,
  Loader,
  Modal,
  Stack,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core'
import { useHotkeys, useMediaQuery } from '@mantine/hooks'
import {
  IconAlertTriangle,
  IconArchive,
  IconHelpCircle,
  IconId,
  IconNotes,
  IconPencil,
  IconRotate,
  IconSparkles,
} from '@tabler/icons-react'
import { useContext, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  ApiError,
  useArchivePatient,
  useNotes,
  usePatient,
  useRestorePatient,
  type Patient,
} from '../api'
import { ChartFooter, ChartTitle, ClinicalStrip, PatientFields } from '../components/Chart'
import { NotesPanel } from '../components/NotesPanel'
import { Shortcut } from '../components/Shortcut'
import { SummaryPanel } from '../components/SummaryPanel'
import { HelpContext, helpClosed } from '../help'
import { formatInstantDate } from '../format'
import { notifySaved, usePatientForm } from '../patientForm'

const fullName = (p: Patient) => `${p.first_name} ${p.last_name}`

function ChartTabs({
  patient,
  editor,
  tab,
  setTab,
  editing,
}: {
  patient: Patient
  editor: ReactNode
  tab: string
  setTab: (tab: string) => void
  editing: boolean
}) {
  const noteInput = useRef<HTMLTextAreaElement>(null)
  const { data: notes } = useNotes(patient.id)

  useHotkeys([
    ['o', () => setTab('overview')],
    ['s', () => !editing && setTab('summary')],
    [
      'n',
      () => {
        if (editing) return
        setTab('notes')
        requestAnimationFrame(() => noteInput.current?.focus())
      },
    ],
  ])

  return (
    <Tabs value={tab} onChange={(value) => value && setTab(value)}>
      <Tabs.List>
        <Tabs.Tab
          value="overview"
          leftSection={<IconId size={16} />}
          rightSection={<Shortcut keys={['O']} />}
        >
          Overview
        </Tabs.Tab>
        <Tabs.Tab
          value="notes"
          leftSection={<IconNotes size={16} />}
          rightSection={
            <Group gap={6} wrap="nowrap">
              <Badge size="xs" variant="light" circle>
                {notes?.length ?? '·'}
              </Badge>
              <Shortcut keys={['N']} />
            </Group>
          }
          disabled={editing}
        >
          Notes
        </Tabs.Tab>
        <Tabs.Tab
          value="summary"
          leftSection={<IconSparkles size={16} />}
          rightSection={<Shortcut keys={['S']} />}
          disabled={editing}
        >
          Summary
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="overview" pt="lg">
        {editor}
      </Tabs.Panel>
      <Tabs.Panel value="summary" pt="lg">
        {tab === 'summary' && <SummaryPanel patientId={patient.id} />}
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

/** Archive sits bottom-left, away from Edit, so it's hard to hit by accident. */
function ViewFooter({ patient, onEdit }: { patient: Patient; onEdit: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const archive = useArchivePatient(patient.id)
  const restore = useRestorePatient(patient.id)
  const failed = archive.isError || restore.isError
  const message = failed
    ? 'That didn’t go through. Check the connection and try again.'
    : patient.archived_at
      ? `Archived ${formatInstantDate(patient.archived_at)}. Hidden from the list; chart and notes are kept.`
      : `Archive ${patient.first_name}? The chart leaves the list until it's restored.`
  const note = (
    <Text size="xs" c={failed ? 'heart.8' : 'dimmed'}>
      {message}
    </Text>
  )

  if (patient.archived_at)
    return (
      <ChartFooter
        left={note}
        right={
          <Button
            size="xs"
            variant="default"
            leftSection={<IconRotate size={14} />}
            loading={restore.isPending}
            onClick={() =>
              restore.mutate(undefined, {
                onSuccess: () => notifySaved(`Restored ${fullName(patient)}`),
              })
            }
          >
            {restore.isError ? 'Retry' : 'Restore'}
          </Button>
        }
      />
    )

  return (
    <ChartFooter
      left={
        confirming ? (
          <>
            <Group gap={6} wrap="nowrap">
              <IconAlertTriangle size={16} color="var(--mantine-color-heart-7)" />
              <Text size="xs" c="heart.8" fw={500}>
                {message}
              </Text>
            </Group>
            <Button size="xs" variant="default" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Button
              size="xs"
              color="heart"
              leftSection={<IconArchive size={14} />}
              loading={archive.isPending}
              onClick={() =>
                archive.mutate(undefined, {
                  onSuccess: () => notifySaved(`Archived ${fullName(patient)}`),
                })
              }
            >
              {archive.isError ? 'Retry' : 'Archive'}
            </Button>
          </>
        ) : (
          <Button
            size="xs"
            variant="default"
            leftSection={<IconArchive size={14} />}
            onClick={() => setConfirming(true)}
          >
            Archive
          </Button>
        )
      }
      right={
        <Button size="xs" variant="default" leftSection={<IconPencil size={14} />} onClick={onEdit}>
          Edit
        </Button>
      }
    />
  )
}

export function PatientDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const mobile = useMediaQuery('(max-width: 48em)')
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState('overview')
  const help = useContext(HelpContext)
  const [zoomed, setZoomed] = useState(false)
  const covered = help.opened || zoomed // Esc belongs to the window on top
  const { data, isPending, error } = usePatient(Number(id))
  const { form, save, submit, saveError, start } = usePatientForm(Number(id))
  const close = () => {
    if (covered || performance.now() - helpClosed.at < 300) return // that Escape was Help's
    if (state?.fromList) navigate(-1)
    else navigate({ pathname: '/patients', search: params.toString() }, { replace: true })
  }
  const edit = editing ? form : undefined
  const values = editing ? form.values : data

  return (
    <Modal
      opened
      onClose={close}
      size="xl"
      fullScreen={mobile}
      radius="md"
      title={
        data && values ? (
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <ChartTitle
              values={values}
              archived={Boolean(data.archived_at)}
              id={data.id}
              onZoom={setZoomed}
            />
            <Tooltip label="Chart shortcuts and help (?)">
              <ActionIcon variant="subtle" color="gray" aria-label="Chart help" onClick={help.open}>
                <IconHelpCircle size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ) : (
          'Patient chart'
        )
      }
      styles={{ header: { alignItems: 'flex-start' }, title: { flex: 1 } }}
      // While editing, Close is hidden but keeps its space, so the header doesn't reflow.
      closeButtonProps={{
        'aria-label': 'Close patient chart',
        title: 'Close (Esc)',
        disabled: editing,
        style: editing ? { visibility: 'hidden' } : undefined,
      }}
      closeOnEscape={!editing && !covered}
      closeOnClickOutside={!editing}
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
      ) : (
        <Stack gap="sm">
          <ClinicalStrip values={values!} form={edit} />
          <ChartTabs
            patient={data}
            editor={<PatientFields values={values!} form={edit} />}
            tab={tab}
            setTab={setTab}
            editing={editing}
          />
          {editing ? (
            <ChartFooter
              left={
                saveError && (
                  <Text size="xs" c="heart.8">
                    {saveError}
                  </Text>
                )
              }
              right={
                <>
                  <Button size="xs" variant="default" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button
                    size="xs"
                    loading={save.isPending}
                    onClick={submit(
                      (saved) => {
                        notifySaved(`Saved ${fullName(saved)}`)
                        setEditing(false)
                      },
                      () => setTab('overview'), // show the fields with errors
                    )}
                  >
                    Save
                  </Button>
                </>
              }
            />
          ) : (
            <ViewFooter
              patient={data}
              onEdit={() => {
                start(data)
                setTab('overview')
                setEditing(true)
                requestAnimationFrame(() => document.getElementById('patient-first_name')?.focus())
              }}
            />
          )}
        </Stack>
      )}
    </Modal>
  )
}
