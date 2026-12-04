import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Grid,
  Menu,
  Modal,
  Progress,
  SegmentedControl,
  SimpleGrid,
  Skeleton,
  Stack,
  Switch,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure, useLocalStorage } from '@mantine/hooks'
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCalendarDue,
  IconChartBar,
  IconCheck,
  IconDots,
  IconDroplet,
  IconGenderBigender,
  IconLayoutGrid,
  IconMapPin,
  IconNotes,
  IconSparkles,
  IconStethoscope,
  IconTrash,
  IconUsersGroup,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useBriefing, useDashboard, type DashboardData, type PatientBrief } from '../api'
import { PatientAvatar } from '../components/PatientAvatar'
import { BarList, Columns, PlaceMap, SplitBar } from '../dashboard/charts'
import { formatDate, formatDateTime, timeAgo } from '../format'
import classes from './Dashboard.module.css'

type Size = 's' | 'm' | 'l'
type Placed = { id: string; size: Size }
const SPAN: Record<Size, { base: number; md: number }> = {
  s: { base: 12, md: 4 },
  m: { base: 12, md: 6 },
  l: { base: 12, md: 12 },
}
const SIZE_NAMES: Record<Size, string> = { s: 'Small', m: 'Medium', l: 'Large' }

// Chart colors: the status hues, stepped so each holds up as a filled bar (validated).
const SEGMENTS = [
  { key: 'active', label: 'Active', color: 'teal.7', to: '/patients?status=active' },
  { key: 'inactive', label: 'Inactive', color: 'yellow.7', to: '/patients?status=inactive' },
  { key: 'deceased', label: 'Deceased', color: 'heart.6', to: '/patients?status=deceased' },
  { key: 'archived', label: 'Archived', color: 'gray.6', to: '/patients?archived=true' },
] as const

const swatch = (color: string) => `var(--mantine-color-${color.replace('.', '-')})`
const percent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
const search = (label: string) => `/patients?q=${encodeURIComponent(label)}`

interface ModuleDef {
  id: string
  title: string
  icon: typeof IconNotes
  about: string
  size: Size
  action?: { label: string; to: string }
  render: (data: DashboardData) => ReactNode
}

function PatientLine({ patient, children }: { patient: PatientBrief; children: ReactNode }) {
  const navigate = useNavigate()
  const name = `${patient.first_name} ${patient.last_name}`
  return (
    <UnstyledButton
      onClick={() => navigate(`/patients/${patient.id}`, { state: { fromList: true } })}
      aria-label={`Open chart for ${name}`}
      p={6}
      className={classes.row}
    >
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <PatientAvatar id={patient.id} sex={patient.sex} name={name} size={36} />
        <Box miw={0}>
          <Text fw={600} c="bethesda.9" size="sm">
            {name}
          </Text>
          {children}
        </Box>
      </Group>
    </UnstyledButton>
  )
}

function StatusChart({ counts }: { counts: DashboardData['counts'] }) {
  const total = SEGMENTS.reduce((sum, s) => sum + counts[s.key], 0)
  return (
    <>
      <Progress.Root size={14} radius="xl" aria-hidden>
        {SEGMENTS.map((s) => (
          <Tooltip
            key={s.key}
            label={`${s.label}: ${counts[s.key]} (${percent(counts[s.key], total)}%)`}
          >
            <Progress.Section
              value={(counts[s.key] / Math.max(total, 1)) * 100}
              color={s.color}
              style={{ borderRight: '2px solid var(--mantine-color-body)' }}
            />
          </Tooltip>
        ))}
      </Progress.Root>
      <SimpleGrid cols={{ base: 2, sm: 4 }} mt="md" spacing="sm">
        {SEGMENTS.map((s) => (
          <UnstyledButton key={s.key} component={Link} to={s.to} aria-label={`${s.label} patients`}>
            <Group gap={8} wrap="nowrap" align="flex-start">
              <Box w={10} h={10} mt={6} bg={swatch(s.color)} style={{ borderRadius: '50%' }} />
              <div>
                <Text size="xs" c="dimmed" fw={600} tt="uppercase">
                  {s.label}
                </Text>
                <Text fz={26} fw={800} ff="heading" lh={1.1} c="bethesda.9">
                  {counts[s.key]}
                </Text>
                <Text size="xs" c="dimmed">
                  {percent(counts[s.key], total)}%
                </Text>
              </div>
            </Group>
          </UnstyledButton>
        ))}
      </SimpleGrid>
    </>
  )
}

const BRIEFING_FALLBACK = {
  no_key: 'No Anthropic key is set, so a template wrote this.',
  unavailable: 'Claude didn’t answer in time, so a template wrote this.',
  incomplete: 'Claude’s reply was incomplete, so a template wrote this.',
}

function ClinicBriefing() {
  const { data, isPending, isError, isFetching, refetch } = useBriefing()
  if (isPending) return <Skeleton h={60} />
  if (isError)
    return (
      <Text size="sm" c="dimmed">
        Couldn’t load the briefing.{' '}
        <Button size="compact-xs" variant="default" onClick={() => refetch()}>
          Retry
        </Button>
      </Text>
    )
  const ai = data.source === 'ai'
  return (
    <Stack gap="xs">
      <Text size="md" lh={1.6}>
        {data.text}
      </Text>
      <Group gap="xs">
        <Tooltip
          label={
            ai
              ? `Written by ${data.model} from practice-wide numbers only.`
              : BRIEFING_FALLBACK[data.fallback_reason ?? 'no_key']
          }
          multiline
          w={260}
        >
          <Badge
            variant="light"
            color={ai ? 'violet' : 'gray'}
            tt="none"
            leftSection={ai && <IconSparkles size={12} />}
          >
            {ai ? 'Written by Claude' : 'Template summary'}
          </Badge>
        </Tooltip>
        <Text size="xs" c="dimmed">
          From totals only: no names or charts are sent.
        </Text>
        {data.fallback_reason && data.fallback_reason !== 'no_key' && (
          <Button
            size="compact-xs"
            variant="default"
            loading={isFetching}
            onClick={() => refetch()}
          >
            Try Claude again
          </Button>
        )}
      </Group>
    </Stack>
  )
}

const MODULES: ModuleDef[] = [
  {
    id: 'briefing',
    title: 'Clinic briefing',
    icon: IconSparkles,
    about: 'A few sentences about the whole practice, written by Claude from totals only.',
    size: 'l',
    render: () => <ClinicBriefing />,
  },
  {
    id: 'notes',
    title: 'Latest notes',
    icon: IconNotes,
    about: 'The newest chart notes across all patients.',
    size: 'm',
    render: (data) =>
      data.recent_notes.length ? (
        <Stack gap={2}>
          {data.recent_notes.map(({ note, patient }) => (
            <PatientLine key={note.id} patient={patient}>
              <Text size="xs" c="dimmed">
                {formatDateTime(note.taken_at)}
              </Text>
              <Text size="sm" lineClamp={2}>
                {note.body}
              </Text>
            </PatientLine>
          ))}
        </Stack>
      ) : (
        <Text c="dimmed" size="sm">
          No notes yet.
        </Text>
      ),
  },
  {
    id: 'due',
    title: 'Due for a visit',
    icon: IconCalendarDue,
    about: 'Active patients with no visit in the last 12 months, never-seen first.',
    size: 'm',
    action: { label: 'View all', to: '/patients?status=active&sort=last_visit&order=asc' },
    render: (data) => (
      <>
        <Text size="sm" c="dimmed" mb="xs">
          {data.due_count} active {data.due_count === 1 ? 'patient has' : 'patients have'} no visit
          in the last 12 months.
        </Text>
        <Stack gap={2}>
          {data.due.map((patient) => (
            <PatientLine key={patient.id} patient={patient}>
              <Text size="xs" c="dimmed">
                {patient.last_visit
                  ? `Last visit ${formatDate(patient.last_visit)} · ${timeAgo(patient.last_visit)}`
                  : 'Never seen here'}
              </Text>
            </PatientLine>
          ))}
        </Stack>
      </>
    ),
  },
  {
    id: 'conditions',
    title: 'Most common conditions',
    icon: IconStethoscope,
    about: 'Conditions recorded most often. Click one to see those patients.',
    size: 's',
    render: (data) => (
      <BarList items={data.profile.conditions} color="bethesda.5" linkTo={(t) => search(t.label)} />
    ),
  },
  {
    id: 'allergies',
    title: 'Most common allergies',
    icon: IconAlertTriangle,
    about: 'Allergies recorded most often. Click one to see those patients.',
    size: 's',
    render: (data) => (
      <BarList items={data.profile.allergies} color="heart.6" linkTo={(t) => search(t.label)} />
    ),
  },
  {
    id: 'ages',
    title: 'Patients by age',
    icon: IconUsersGroup,
    about: 'Current patients in age bands.',
    size: 's',
    render: (data) => <Columns items={data.profile.ages} color="teal.6" />,
  },
  {
    id: 'map',
    title: 'Where patients live',
    icon: IconMapPin,
    about: 'Patients per town, drawn to scale. Click a town to see its patients.',
    size: 'm',
    render: (data) => <PlaceMap places={data.profile.places} />,
  },
  {
    id: 'status',
    title: 'Patients by status',
    icon: IconChartBar,
    about: 'Active, inactive, deceased and archived, with links to each list.',
    size: 'm',
    action: { label: 'Open list', to: '/patients' },
    render: (data) => <StatusChart counts={data.counts} />,
  },
  {
    id: 'blood',
    title: 'Blood types',
    icon: IconDroplet,
    about: 'Current patients by blood type.',
    size: 's',
    render: (data) => <BarList items={data.profile.blood_types} color="heart.4" />,
  },
  {
    id: 'sex',
    title: 'Female and male',
    icon: IconGenderBigender,
    about: 'Current patients by recorded sex.',
    size: 's',
    render: (data) => (
      <SplitBar items={data.profile.sexes} colors={['grape.5', 'bethesda.5', 'gray.4']} />
    ),
  },
]
const BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]))
const DEFAULT: Placed[] = MODULES.filter((m) => !['blood', 'sex'].includes(m.id)).map(
  ({ id, size }) => ({ id, size }),
)

function ModuleCard({
  def,
  size,
  data,
  onSize,
  onRemove,
}: {
  def: ModuleDef
  size: Size
  data: DashboardData
  onSize: (size: Size) => void
  onRemove: () => void
}) {
  const Icon = def.icon
  return (
    <Card withBorder radius="md" p="lg" h="100%">
      <Group justify="space-between" wrap="nowrap" mb="sm">
        <Group gap={10} wrap="nowrap">
          <ThemeIcon variant="light" size={30} radius="md">
            <Icon size={18} />
          </ThemeIcon>
          <Title order={4}>{def.title}</Title>
        </Group>
        <Group gap={4} wrap="nowrap">
          {def.action && (
            <Button
              component={Link}
              to={def.action.to}
              size="compact-sm"
              variant="light"
              rightSection={<IconArrowRight size={14} />}
            >
              {def.action.label}
            </Button>
          )}
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" aria-label={`${def.title} options`}>
                <IconDots size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Size</Menu.Label>
              {(['s', 'm', 'l'] as Size[]).map((s) => (
                <Menu.Item
                  key={s}
                  onClick={() => onSize(s)}
                  rightSection={s === size && <IconCheck size={14} />}
                >
                  {SIZE_NAMES[s]}
                </Menu.Item>
              ))}
              <Menu.Divider />
              <Menu.Item color="heart" leftSection={<IconTrash size={14} />} onClick={onRemove}>
                Remove from dashboard
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>
      {def.render(data)}
    </Card>
  )
}

/** Pick modules by name, turn them on or off, size and order them. Saved in this browser. */
function Customize({
  layout,
  setLayout,
  opened,
  onClose,
}: {
  layout: Placed[]
  setLayout: (layout: Placed[]) => void
  opened: boolean
  onClose: () => void
}) {
  const on = new Map(layout.map((p, i) => [p.id, i]))
  const move = (id: string, step: number) => {
    const i = on.get(id)!
    const next = [...layout]
    const j = Math.min(Math.max(i + step, 0), next.length - 1)
    ;[next[i], next[j]] = [next[j], next[i]]
    setLayout(next)
  }
  // Modules on the dashboard first, in order; the rest after.
  const rows = [...layout.map((p) => BY_ID[p.id]), ...MODULES.filter((m) => !on.has(m.id))]
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Title order={3}>Customize dashboard</Title>}
      size="lg"
    >
      <Stack gap={4}>
        {rows.map((def) => {
          const placed = layout.find((p) => p.id === def.id)
          const Icon = def.icon
          return (
            <Group
              key={def.id}
              justify="space-between"
              wrap="nowrap"
              p="xs"
              className={classes.row}
            >
              <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                <Switch
                  checked={Boolean(placed)}
                  onChange={(e) =>
                    setLayout(
                      e.currentTarget.checked
                        ? [...layout, { id: def.id, size: def.size }]
                        : layout.filter((p) => p.id !== def.id),
                    )
                  }
                  aria-label={`Show ${def.title}`}
                />
                <ThemeIcon
                  variant="light"
                  size={28}
                  radius="md"
                  color={placed ? 'bethesda' : 'gray'}
                >
                  <Icon size={16} />
                </ThemeIcon>
                <Box miw={0}>
                  <Text size="sm" fw={600}>
                    {def.title}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {def.about}
                  </Text>
                </Box>
              </Group>
              {placed && (
                <Group gap={4} wrap="nowrap">
                  <SegmentedControl
                    size="xs"
                    value={placed.size}
                    data={[
                      { value: 's', label: 'S' },
                      { value: 'm', label: 'M' },
                      { value: 'l', label: 'L' },
                    ]}
                    onChange={(size) =>
                      setLayout(
                        layout.map((p) => (p.id === def.id ? { ...p, size: size as Size } : p)),
                      )
                    }
                    aria-label={`${def.title} size`}
                  />
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={`Move ${def.title} up`}
                    onClick={() => move(def.id, -1)}
                  >
                    <IconArrowUp size={16} />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={`Move ${def.title} down`}
                    onClick={() => move(def.id, 1)}
                  >
                    <IconArrowDown size={16} />
                  </ActionIcon>
                </Group>
              )}
            </Group>
          )
        })}
      </Stack>
      <Group justify="space-between" mt="md">
        <Button variant="subtle" color="gray" onClick={() => setLayout(DEFAULT)}>
          Reset to default
        </Button>
        <Button onClick={onClose}>Done</Button>
      </Group>
    </Modal>
  )
}

export function Dashboard() {
  const { data, isPending, isError, refetch } = useDashboard()
  const [saved, setLayout] = useLocalStorage<Placed[]>({
    key: 'bethesda.dashboard',
    defaultValue: DEFAULT,
  })
  const layout = saved.filter((p) => BY_ID[p.id] && p.size in SPAN) // ignore anything stale
  const [customizing, customize] = useDisclosure()

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Dashboard</Title>
          <Text c="dimmed" size="sm" mih={20}>
            {data &&
              new Date(data.generated_at).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
          </Text>
        </div>
        <Button
          variant="default"
          leftSection={<IconLayoutGrid size={16} />}
          onClick={customize.open}
        >
          Customize
        </Button>
      </Group>

      {isError ? (
        <Alert color="heart" title="Couldn't load the dashboard">
          <Group justify="space-between">
            <Text size="sm">The server didn't respond.</Text>
            <Button size="xs" variant="default" onClick={() => refetch()}>
              Retry
            </Button>
          </Group>
        </Alert>
      ) : isPending ? (
        <Grid>
          {layout.map((p) => (
            <Grid.Col key={p.id} span={SPAN[p.size]}>
              <Skeleton h={220} radius="md" />
            </Grid.Col>
          ))}
        </Grid>
      ) : layout.length ? (
        <Grid gap="lg">
          {layout.map((p) => (
            <Grid.Col key={p.id} span={SPAN[p.size]}>
              <ModuleCard
                def={BY_ID[p.id]}
                size={p.size}
                data={data}
                onSize={(size) =>
                  setLayout(layout.map((q) => (q.id === p.id ? { ...q, size } : q)))
                }
                onRemove={() => setLayout(layout.filter((q) => q.id !== p.id))}
              />
            </Grid.Col>
          ))}
        </Grid>
      ) : (
        <Card withBorder radius="md" p="xl">
          <Stack align="center" gap="xs">
            <Text fw={600}>Your dashboard is empty</Text>
            <Button leftSection={<IconLayoutGrid size={16} />} onClick={customize.open}>
              Add modules
            </Button>
          </Stack>
        </Card>
      )}
      <Customize
        layout={layout}
        setLayout={setLayout}
        opened={customizing}
        onClose={customize.close}
      />
    </Stack>
  )
}
