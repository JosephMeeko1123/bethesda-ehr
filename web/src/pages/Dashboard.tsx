import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Group,
  Popover,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { useLocalStorage, useMediaQuery } from '@mantine/hooks'
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCalendarDue,
  IconChartBar,
  IconDroplet,
  IconGenderBigender,
  IconGripVertical,
  IconLayoutGrid,
  IconMapPin,
  IconNotes,
  IconSparkles,
  IconStethoscope,
  IconUserPlus,
  IconUsersGroup,
  IconX,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useBriefing, useDashboard, type DashboardData, type PatientBrief } from '../api'
import { PatientAvatar } from '../components/PatientAvatar'
import { BarList, SplitBar } from '../dashboard/charts'
import { formatDate, formatInstantDate } from '../format'
import classes from './Dashboard.module.css'

type Size = 's' | 'm' | 'l'
type Placed = { id: string; size: Size }

// Twelve columns: three small cards, a small and a medium, or one large card fill a row.
const SPAN: Record<Size, number> = { s: 4, m: 8, l: 12 }
// Bigger cards show more rows.
const ROWS: Record<Size, number> = { s: 4, m: 5, l: 8 }
const NEXT: Record<Size, Size> = { s: 'm', m: 'l', l: 's' }
const SIZE_NAMES: Record<Size, string> = { s: 'Small', m: 'Medium', l: 'Large' }

// Status hues, stepped so each holds up as a filled bar (validated).
const SEGMENTS = [
  { key: 'active', label: 'Active', color: 'teal.7', to: '/patients?status=active' },
  { key: 'inactive', label: 'Inactive', color: 'yellow.7', to: '/patients?status=inactive' },
  { key: 'deceased', label: 'Deceased', color: 'heart.6', to: '/patients?status=deceased' },
  { key: 'archived', label: 'Archived', color: 'gray.6', to: '/patients?archived=true' },
] as const

const swatch = (color: string) => `var(--mantine-color-${color.replace('.', '-')})`
const search = (label: string) => `/patients?q=${encodeURIComponent(label)}`

interface ModuleDef {
  id: string
  title: string
  icon: typeof IconNotes
  size: Size
  hidden?: boolean
  action?: { label: string; to: string }
  render: (data: DashboardData, rows: number) => ReactNode
}

function PatientLine({ patient, detail }: { patient: PatientBrief; detail?: ReactNode }) {
  const navigate = useNavigate()
  const name = `${patient.first_name} ${patient.last_name}`
  return (
    <UnstyledButton
      onClick={() => navigate(`/patients/${patient.id}`, { state: { fromList: true } })}
      aria-label={`Open chart for ${name}`}
      px={6}
      py={4}
      className={classes.row}
    >
      <Group gap="sm" wrap="nowrap">
        <PatientAvatar id={patient.id} sex={patient.sex} name={name} size={28} />
        <Box miw={0} style={{ flex: 1 }}>
          <Text fw={600} c="bethesda.9" size="sm" truncate>
            {name}
          </Text>
          {detail && (
            <Text size="xs" c="dimmed" truncate>
              {detail}
            </Text>
          )}
        </Box>
      </Group>
    </UnstyledButton>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <Text c="dimmed" size="sm">
      {children}
    </Text>
  )
}

function StatusChart({ counts }: { counts: DashboardData['counts'] }) {
  const total = Math.max(
    1,
    SEGMENTS.reduce((sum, s) => sum + counts[s.key], 0),
  )
  return (
    <Stack gap="sm">
      <Progress.Root size={12} radius="xl" aria-hidden>
        {SEGMENTS.map((s) => (
          <Progress.Section
            key={s.key}
            value={(counts[s.key] / total) * 100}
            color={s.color}
            style={{ borderRight: '2px solid var(--mantine-color-body)' }}
          />
        ))}
      </Progress.Root>
      <SimpleGrid cols={2} spacing={4} verticalSpacing={4}>
        {SEGMENTS.map((s) => (
          <UnstyledButton
            key={s.key}
            component={Link}
            to={s.to}
            className={classes.row}
            px={6}
            py={4}
            aria-label={`${s.label}: ${counts[s.key]} patients. Show them`}
          >
            <Group gap={8} wrap="nowrap">
              <Box w={10} h={10} bg={swatch(s.color)} style={{ borderRadius: '50%' }} />
              <Text size="sm" style={{ flex: 1 }}>
                {s.label}
              </Text>
              <Text size="sm" fw={700} className={classes.number}>
                {counts[s.key]}
              </Text>
            </Group>
          </UnstyledButton>
        ))}
      </SimpleGrid>
    </Stack>
  )
}

const BRIEFING_FALLBACK = {
  no_key: 'No Anthropic key is set, so a template wrote this.',
  unavailable: 'Claude didn’t answer in time, so a template wrote this.',
  incomplete: 'Claude’s reply was incomplete, so a template wrote this.',
}

function ClinicBriefing() {
  const { data, isPending, isError, isFetching, refetch } = useBriefing()
  if (isPending) return <Skeleton h={48} />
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
    <Stack gap={8}>
      <Text size="md" lh={1.55}>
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
    size: 'l',
    render: () => <ClinicBriefing />,
  },
  {
    id: 'notes',
    title: 'Latest notes',
    icon: IconNotes,
    size: 'm',
    render: (data, rows) =>
      data.recent_notes.length ? (
        <Stack gap={0}>
          {data.recent_notes.slice(0, rows).map(({ note, patient }) => (
            <PatientLine
              key={note.id}
              patient={patient}
              detail={`${formatInstantDate(note.taken_at)} · ${note.body}`}
            />
          ))}
        </Stack>
      ) : (
        <Empty>No notes yet.</Empty>
      ),
  },
  {
    id: 'due',
    title: 'Overdue for a visit',
    icon: IconCalendarDue,
    size: 's',
    action: { label: 'View all', to: '/patients?status=active&sort=last_visit&order=asc' },
    render: (data, rows) =>
      data.due.length ? (
        <Stack gap={0}>
          {data.due.slice(0, rows).map((patient) => (
            <PatientLine
              key={patient.id}
              patient={patient}
              detail={`Last visit ${formatDate(patient.last_visit!)}`}
            />
          ))}
        </Stack>
      ) : (
        <Empty>Everyone has been seen in the last 12 months.</Empty>
      ),
  },
  {
    id: 'new',
    title: 'New patients',
    icon: IconUserPlus,
    size: 's',
    render: (data, rows) =>
      data.new.length ? (
        <Stack gap={0}>
          {data.new.slice(0, rows).map((patient) => (
            <PatientLine key={patient.id} patient={patient} />
          ))}
        </Stack>
      ) : (
        <Empty>Every active patient has had a first visit.</Empty>
      ),
  },
  {
    id: 'conditions',
    title: 'Common conditions',
    icon: IconStethoscope,
    size: 's',
    render: (data) => (
      <BarList items={data.profile.conditions} color="bethesda.5" linkTo={(t) => search(t.label)} />
    ),
  },
  {
    id: 'allergies',
    title: 'Common allergies',
    icon: IconAlertTriangle,
    size: 's',
    render: (data) => (
      <BarList items={data.profile.allergies} color="heart.6" linkTo={(t) => search(t.label)} />
    ),
  },
  {
    id: 'ages',
    title: 'Patients by age',
    icon: IconUsersGroup,
    size: 's',
    render: (data) => (
      <BarList
        items={data.profile.ages.map((t) => ({ ...t, label: `${t.label} yrs` }))}
        color="teal.6"
      />
    ),
  },
  {
    id: 'towns',
    title: 'Patients by town',
    icon: IconMapPin,
    size: 's',
    render: (data) => (
      <BarList
        items={data.profile.places.slice(0, 6).map((p) => ({ label: p.city, count: p.count }))}
        color="grape.5"
        linkTo={(t) => search(t.label)}
      />
    ),
  },
  {
    id: 'status',
    title: 'Patients by status',
    icon: IconChartBar,
    size: 's',
    render: (data) => <StatusChart counts={data.counts} />,
  },
  {
    id: 'blood',
    title: 'Blood types',
    icon: IconDroplet,
    size: 's',
    hidden: true,
    render: (data) => <BarList items={data.profile.blood_types} color="heart.4" />,
  },
  {
    id: 'sex',
    title: 'Female and male',
    icon: IconGenderBigender,
    size: 's',
    hidden: true,
    render: (data) => (
      <SplitBar items={data.profile.sexes} colors={['grape.5', 'bethesda.5', 'gray.4']} />
    ),
  },
]
const BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]))
const DEFAULT: Placed[] = MODULES.filter((m) => !m.hidden).map(({ id, size }) => ({ id, size }))

function ModuleCard({
  def,
  size,
  span,
  resizable,
  data,
  onSize,
  onHide,
}: {
  def: ModuleDef
  size: Size
  span: number
  resizable: boolean
  data: DashboardData
  onSize: () => void
  onHide: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: def.id })
  const Icon = def.icon
  return (
    <Card
      ref={setNodeRef}
      withBorder
      radius="md"
      p="md"
      style={{
        gridColumn: `span ${span}`,
        transform: CSS.Translate.toString(transform),
        transition,
        zIndex: isDragging ? 2 : undefined,
        boxShadow: isDragging ? 'var(--mantine-shadow-lg)' : undefined,
      }}
    >
      <Group justify="space-between" wrap="nowrap" mb="sm" gap={4}>
        <Group
          gap={8}
          wrap="nowrap"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className={classes.handle}
          aria-label={`Move ${def.title}`}
          style={{ flex: 1, minWidth: 0 }}
        >
          <IconGripVertical size={16} className={classes.grip} aria-hidden />
          <ThemeIcon variant="light" size={26} radius="md">
            <Icon size={16} />
          </ThemeIcon>
          <Text component="h3" fw={700} m={0} truncate>
            {def.title}
          </Text>
        </Group>
        {def.action && (
          <Button
            component={Link}
            to={def.action.to}
            size="compact-xs"
            variant="light"
            rightSection={<IconArrowRight size={12} />}
          >
            {def.action.label}
          </Button>
        )}
        {resizable && (
          <Tooltip label={`${SIZE_NAMES[size]}. Click for ${SIZE_NAMES[NEXT[size]].toLowerCase()}`}>
            <Button
              size="compact-xs"
              variant="default"
              w={26}
              px={0}
              onClick={onSize}
              aria-label={`${def.title} size: ${SIZE_NAMES[size]}. Change size`}
            >
              {size.toUpperCase()}
            </Button>
          </Tooltip>
        )}
        <Tooltip label="Hide (bring it back from Customize)">
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            onClick={onHide}
            aria-label={`Hide ${def.title}`}
          >
            <IconX size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {def.render(data, ROWS[size])}
    </Card>
  )
}

/** Show or hide modules. Size and order are set right on the cards. */
function Customize({
  layout,
  setLayout,
}: {
  layout: Placed[]
  setLayout: (layout: Placed[]) => void
}) {
  const shown = new Set(layout.map((p) => p.id))
  return (
    <Popover position="bottom-end" shadow="md" width={260} withinPortal>
      <Popover.Target>
        <Button variant="default" size="xs" leftSection={<IconLayoutGrid size={14} />}>
          Customize
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="xs" c="dimmed" mb="xs">
          Show or hide cards. Drag a card by its title to move it.
        </Text>
        <Stack gap={8}>
          {MODULES.map((def) => {
            const Icon = def.icon
            return (
              <Checkbox
                key={def.id}
                checked={shown.has(def.id)}
                onChange={(e) =>
                  setLayout(
                    e.currentTarget.checked
                      ? [...layout, { id: def.id, size: def.size }]
                      : layout.filter((p) => p.id !== def.id),
                  )
                }
                label={
                  <Group gap={6} wrap="nowrap">
                    <Icon size={14} />
                    {def.title}
                  </Group>
                }
              />
            )
          })}
        </Stack>
        <Button variant="subtle" color="gray" size="xs" mt="sm" onClick={() => setLayout(DEFAULT)}>
          Reset to default
        </Button>
      </Popover.Dropdown>
    </Popover>
  )
}

export function Dashboard() {
  const { data, isPending, isError, refetch } = useDashboard()
  const [saved, setLayout] = useLocalStorage<Placed[]>({
    key: 'bethesda.dashboard.v2',
    defaultValue: DEFAULT,
  })
  const layout = saved.filter((p) => BY_ID[p.id] && p.size in SPAN) // ignore anything stale
  const wide = useMediaQuery('(min-width: 62em)', true)
  const span = (size: Size) => (wide ? SPAN[size] : 12)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = layout.findIndex((p) => p.id === active.id)
    const to = layout.findIndex((p) => p.id === over.id)
    setLayout(arrayMove(layout, from, to))
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="sm" align="baseline">
          <Title order={2}>Dashboard</Title>
          {data && (
            <Text c="dimmed" size="sm">
              {new Date(data.generated_at).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          )}
        </Group>
        <Customize layout={layout} setLayout={setLayout} />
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
        <div className={classes.grid}>
          {layout.map((p) => (
            <Skeleton
              key={p.id}
              h={200}
              radius="md"
              style={{ gridColumn: `span ${span(p.size)}` }}
            />
          ))}
        </div>
      ) : layout.length ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={layout.map((p) => p.id)} strategy={rectSortingStrategy}>
            <div className={classes.grid}>
              {layout.map((p) => (
                <ModuleCard
                  key={p.id}
                  def={BY_ID[p.id]}
                  size={p.size}
                  span={span(p.size)}
                  resizable={wide}
                  data={data}
                  onSize={() =>
                    setLayout(layout.map((q) => (q.id === p.id ? { ...q, size: NEXT[q.size] } : q)))
                  }
                  onHide={() => setLayout(layout.filter((q) => q.id !== p.id))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <Card withBorder radius="md" p="xl">
          <Stack align="center" gap="xs">
            <Text fw={600}>Every card is hidden</Text>
            <Button variant="default" onClick={() => setLayout(DEFAULT)}>
              Show the default cards
            </Button>
          </Stack>
        </Card>
      )}
    </Stack>
  )
}
