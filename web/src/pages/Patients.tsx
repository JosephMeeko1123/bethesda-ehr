import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Center,
  Group,
  Highlight,
  Loader,
  Pagination,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { Link, Navigate, Outlet, useNavigate, useSearchParams } from 'react-router'
import {
  PAGE_SIZE,
  usePatients,
  type Order,
  type PatientQuery,
  type PatientRow,
  type Sort,
  type Status,
} from '../api'
import { ageFrom, excerpt, formatDate, formatInstantDate, timeAgo } from '../format'
import { STATUSES, sexMeta, statusMeta } from '../labels'
import { hiddenMatch, searchTerms } from '../matching'

const MAX_PAGE = 10_000
const NEXT_ORDER: Record<Order | '', Order | ''> = { '': 'asc', asc: 'desc', desc: '' }
const FILTERS = [
  { value: 'all', label: 'All', color: 'bethesda' },
  ...STATUSES,
  { value: 'archived', label: 'Archived', color: 'gray.7' },
]

function parsePage(raw: string | null): number {
  const page = Number(raw)
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1
}

/** All list state lives in the URL: shareable, survives reload, and Back works. */
function useListParams() {
  const [params, setParams] = useSearchParams()
  const query: PatientQuery = {
    q: params.get('q') ?? '',
    status: (params.get('status') ?? '') as Status | '',
    sort: (params.get('sort') ?? '') as Sort | '',
    order: (params.get('order') ?? '') as Order | '',
    page: parsePage(params.get('page')),
    archived: params.get('archived') === 'true',
  }
  const update = (changes: Partial<Record<keyof PatientQuery, string | number | boolean>>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!('page' in changes)) next.delete('page')
        for (const [key, value] of Object.entries(changes)) {
          if (!value || (key === 'page' && value === 1)) next.delete(key)
          else next.set(key, String(value))
        }
        return next
      },
      { replace: true },
    )
  return { query, params, update }
}

function SortCarets({ order }: { order: Order | '' }) {
  const color = (on: boolean) => `var(--mantine-color-${on ? 'bethesda-5' : 'gray-4'})`
  return (
    <svg width={8} height={12} viewBox="0 0 8 12" aria-hidden>
      <path d="M4 0 8 5H0z" fill={color(order === 'asc')} />
      <path d="M4 12 0 7h8z" fill={color(order === 'desc')} />
    </svg>
  )
}

function SortHeader({
  label,
  field,
  query,
  onSort,
  desktopOnly,
}: {
  label: string
  field: Sort
  query: PatientQuery
  onSort: (sort: Sort | '', order: Order | '') => void
  desktopOnly?: boolean
}) {
  const order = query.sort === field ? query.order || 'asc' : ''
  const next = NEXT_ORDER[order]
  return (
    <Table.Th
      aria-sort={order === 'asc' ? 'ascending' : order === 'desc' ? 'descending' : 'none'}
      visibleFrom={desktopOnly ? 'sm' : undefined}
      style={
        field === 'name'
          ? undefined
          : { whiteSpace: 'nowrap', width: '1%', minWidth: field === 'status' ? 128 : undefined }
      }
    >
      <UnstyledButton onClick={() => onSort(next && field, next)} fw={600} fz="sm">
        <Group gap={6} wrap="nowrap">
          {label}
          <SortCarets order={order} />
        </Group>
      </UnstyledButton>
    </Table.Th>
  )
}

function ResultsLine({
  data,
  query,
  updating,
}: {
  data?: { total: number; page: number; items: unknown[] }
  query: PatientQuery
  updating: boolean
}) {
  if (updating) return <>Updating results…</>
  if (!data) return <>Loading patients…</>
  if (!data.total) return <>No patients found</>
  const first = (data.page - 1) * PAGE_SIZE + 1
  const last = first + data.items.length - 1
  const what = query.archived
    ? 'archived patients'
    : query.q || query.status
      ? 'matching patients'
      : 'patients'
  return (
    <>
      Showing{' '}
      <Text span fw={700} c="bethesda.9">
        {first}–{last}
      </Text>{' '}
      of{' '}
      <Text span fw={700} c="bethesda.9">
        {data.total}
      </Text>{' '}
      {what}
    </>
  )
}

function EmptyState({
  query,
  update,
}: {
  query: PatientQuery
  update: ReturnType<typeof useListParams>['update']
}) {
  const scope = query.archived
    ? 'archived '
    : query.status
      ? `${statusMeta(query.status).label.toLowerCase()} `
      : ''
  return (
    <Stack align="center" gap="xs" p="xl">
      <Text fw={600} ta="center">
        No {scope}patients{query.q ? ` match "${query.q}"` : ''}
      </Text>
      {(query.status || query.archived) && query.q && (
        <Text size="sm" c="dimmed" ta="center">
          The {query.archived ? 'Archived' : statusMeta(query.status as Status).label} filter is on.
        </Text>
      )}
      <Group gap="xs" justify="center">
        {(query.status || query.archived) && (
          <Button size="xs" onClick={() => update({ status: '', archived: false })}>
            Search all patients
          </Button>
        )}
        {query.q && (
          <Button variant="light" size="xs" onClick={() => update({ q: '' })}>
            Clear search
          </Button>
        )}
      </Group>
    </Stack>
  )
}

function Row({ p, words, onOpen }: { p: PatientRow; words: string[]; onOpen: () => void }) {
  const hl = (text: string) => (
    <Highlight span inherit highlight={words} color="yellow">
      {text}
    </Highlight>
  )
  const field = p.note_match ? null : hiddenMatch(p, words)
  return (
    <Table.Tr
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      tabIndex={0}
      aria-label={`Open chart for ${p.first_name} ${p.last_name}`}
      style={{ cursor: 'pointer' }}
    >
      <Table.Td>
        <Text fw={600} c="bethesda.9">
          {hl(`${p.last_name}, ${p.first_name}`)}
        </Text>
        <Text size="xs" c="dimmed">
          {hl(sexMeta(p.sex).label)}
          <Text span hiddenFrom="sm" inherit>
            {' · '}
            {hl(`${formatDate(p.dob)} · ${ageFrom(p.dob)} yrs`)}
          </Text>
        </Text>
        {p.note_match && (
          <Text size="xs" c="dimmed" lineClamp={2} maw={420} mt={2}>
            <Text span fw={600} c="bethesda.7" inherit>
              Note · {formatInstantDate(p.note_match.taken_at)}:{' '}
            </Text>
            {hl(excerpt(p.note_match.body, words))}
          </Text>
        )}
        {field && (
          <Text size="xs" c="dimmed" lineClamp={2} maw={420} mt={2}>
            <Text span fw={600} c="bethesda.7" inherit>
              {field.label}:{' '}
            </Text>
            <Highlight span inherit highlight={field.highlight} color="yellow">
              {field.value}
            </Highlight>
          </Text>
        )}
      </Table.Td>
      <Table.Td visibleFrom="sm" style={{ whiteSpace: 'nowrap' }}>
        <Text size="sm">{hl(formatDate(p.dob))}</Text>
        <Text size="xs" c="dimmed">
          {hl(`${ageFrom(p.dob)} yrs`)}
        </Text>
      </Table.Td>
      <Table.Td visibleFrom="sm" style={{ whiteSpace: 'nowrap' }}>
        {p.last_visit ? (
          <>
            <Text size="sm">{hl(formatDate(p.last_visit))}</Text>
            <Text size="xs" c="dimmed">
              {timeAgo(p.last_visit)}
            </Text>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            No visits yet
          </Text>
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }}>
        {p.archived_at ? (
          <Badge color="gray.7" variant="outline">
            Archived
          </Badge>
        ) : (
          <Badge color={statusMeta(p.status).color} variant="light">
            {hl(statusMeta(p.status).label)}
          </Badge>
        )}
      </Table.Td>
    </Table.Tr>
  )
}

export function Patients() {
  const navigate = useNavigate()
  const { query, params, update } = useListParams()
  const { data, isPending, isError, isFetching, isPlaceholderData, refetch } = usePatients(query)
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filter = query.archived ? 'archived' : query.status || 'all'

  if (data && !isPlaceholderData && data.total > 0 && query.page > pages) {
    const lastPage = new URLSearchParams(params)
    lastPage.set('page', String(pages))
    return <Navigate to={{ search: lastPage.toString() }} replace />
  }

  const words = searchTerms(query.q)
  const openPatient = (id: number) =>
    navigate({ pathname: String(id), search: params.toString() }, { state: { fromList: true } })
  const onSort = (sort: Sort | '', order: Order | '') => update({ sort, order })

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" gap="sm">
        <div>
          <Group gap="sm" align="center">
            <Title order={2}>Patients</Title>
            <Tooltip label="Add patient">
              <ActionIcon
                component={Link}
                to={{ pathname: 'new', search: params.toString() }}
                size="lg"
                aria-label="Add patient"
              >
                <IconPlus size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
          <Text c="dimmed" size="sm" aria-live="polite">
            {isError && !data ? (
              'Patients unavailable'
            ) : (
              <ResultsLine data={data} query={query} updating={isPlaceholderData} />
            )}
          </Text>
        </div>
        <SegmentedControl
          value={filter}
          onChange={(value) =>
            update({
              status: STATUSES.some((s) => s.value === value) ? value : '',
              archived: value === 'archived',
            })
          }
          data={FILTERS.map(({ value, label }) => ({ value, label }))}
          color={FILTERS.find((f) => f.value === filter)?.color}
          aria-label="Filter patients"
        />
      </Group>

      {isError && (
        <Alert color="heart" title="Couldn't load patients">
          <Group justify="space-between">
            <Text size="sm">The server didn't respond. Your filters are kept.</Text>
            <Button size="xs" variant="white" color="heart" onClick={() => refetch()}>
              Retry
            </Button>
          </Group>
        </Alert>
      )}

      <Card withBorder padding={0} radius="md">
        {isPending ? (
          <Center p="xl">
            <Loader />
          </Center>
        ) : data && data.total === 0 ? (
          <EmptyState query={query} update={update} />
        ) : (
          <Table.ScrollContainer minWidth={320}>
            <Table
              highlightOnHover
              highlightOnHoverColor="bethesda.0"
              verticalSpacing="sm"
              horizontalSpacing="md"
              style={{
                opacity: isFetching && isPlaceholderData ? 0.55 : 1,
                transition: 'opacity 120ms',
              }}
            >
              <Table.Thead bg="gray.0">
                <Table.Tr>
                  <SortHeader label="Patient" field="name" query={query} onSort={onSort} />
                  <SortHeader
                    label="Date of birth"
                    field="dob"
                    query={query}
                    onSort={onSort}
                    desktopOnly
                  />
                  <SortHeader
                    label="Last visit"
                    field="last_visit"
                    query={query}
                    onSort={onSort}
                    desktopOnly
                  />
                  <SortHeader label="Status" field="status" query={query} onSort={onSort} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data?.items.map((p) => (
                  <Row key={p.id} p={p} words={words} onOpen={() => openPatient(p.id)} />
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>

      {pages > 1 && (
        <Group justify="center">
          <Pagination
            total={pages}
            value={query.page}
            onChange={(page) => update({ page })}
            disabled={isPlaceholderData}
          />
        </Group>
      )}

      <Box>
        <Outlet />
      </Box>
    </Stack>
  )
}
