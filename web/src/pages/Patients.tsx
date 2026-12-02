import {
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
  UnstyledButton,
} from '@mantine/core'
import { IconActivity, IconCake, IconCalendarEvent, IconUser } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Navigate, Outlet, useNavigate, useSearchParams } from 'react-router'
import {
  PAGE_SIZE,
  usePatients,
  type Order,
  type PatientQuery,
  type Sort,
  type Status,
} from '../api'
import { ageFrom, exactDate, excerpt, formatDate, formatInstantDate, timeAgo } from '../format'
import { STATUSES, sexMeta, statusMeta } from '../labels'

const MAX_PAGE = 10_000

function parsePage(raw: string | null): number {
  const page = Number(raw)
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1
}

function useListParams() {
  const [params, setParams] = useSearchParams()
  const query: PatientQuery = {
    q: params.get('q') ?? '',
    status: (params.get('status') ?? '') as Status | '',
    sort: (params.get('sort') ?? '') as Sort | '',
    order: (params.get('order') ?? '') as Order | '',
    page: parsePage(params.get('page')),
  }
  const update = (changes: Partial<Record<keyof PatientQuery, string | number>>) =>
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

const NEXT_ORDER: Record<Order | '', Order | ''> = { '': 'asc', asc: 'desc', desc: '' }

function SortHeader({
  label,
  icon,
  field,
  query,
  onSort,
  desktopOnly,
}: {
  label: string
  icon: ReactNode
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
          : { whiteSpace: 'nowrap', width: '1%', minWidth: field === 'status' ? 112 : undefined }
      }
    >
      <UnstyledButton onClick={() => onSort(next && field, next)} fw={600} fz="sm">
        <Group gap={6} wrap="nowrap" align="center">
          <Text span c="dimmed" display="flex" aria-hidden>
            {icon}
          </Text>
          {label}
          <SortCarets order={order} />
        </Group>
      </UnstyledButton>
    </Table.Th>
  )
}

export function Patients() {
  const navigate = useNavigate()
  const { query, params, update } = useListParams()
  const { data, isPending, isError, isFetching, isPlaceholderData, refetch } = usePatients(query)
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const first = data && data.total ? (data.page - 1) * PAGE_SIZE + 1 : 0
  const last = data ? first + data.items.length - (data.items.length ? 1 : 0) : 0
  const openPatient = (id: number) =>
    navigate({ pathname: String(id), search: params.toString() }, { state: { fromList: true } })
  const outOfRange = data && !isPlaceholderData && data.total > 0 && query.page > pages

  if (outOfRange) {
    const lastPage = new URLSearchParams(params)
    lastPage.set('page', String(pages))
    return <Navigate to={{ search: lastPage.toString() }} replace />
  }
  const onSort = (sort: Sort | '', order: Order | '') => update({ sort, order })
  const dateQuery = exactDate(query.q)
  const searchWords = dateQuery
    ? [formatDate(dateQuery)]
    : query.q.replace(/,/g, ' ').split(/\s+/).filter(Boolean)
  const hl = (text: string) => (
    <Highlight span inherit highlight={searchWords} color="yellow">
      {text}
    </Highlight>
  )

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" gap="sm">
        <div>
          <Title order={2}>Patients</Title>
          <Text c="dimmed" size="sm" aria-live="polite">
            {isPlaceholderData ? (
              'Updating results…'
            ) : isError && !data ? (
              'Patients unavailable'
            ) : data ? (
              data.total ? (
                <>
                  Showing{' '}
                  <Text span fw={700} c="bethesda.9">
                    {first}–{last}
                  </Text>{' '}
                  of{' '}
                  <Text span fw={700} c="bethesda.9">
                    {data.total}
                  </Text>{' '}
                  {query.q || query.status ? 'matching patients' : 'patients'}
                </>
              ) : (
                'No patients found'
              )
            ) : (
              'Loading patients…'
            )}
          </Text>
        </div>
        <SegmentedControl
          value={query.status || 'all'}
          onChange={(value) => update({ status: value === 'all' ? '' : value })}
          data={[{ value: 'all', label: 'All' }, ...STATUSES]}
          aria-label="Filter by status"
          color={query.status ? statusMeta(query.status).color : 'dark'}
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

      <Card withBorder padding={0} radius="md" pos="relative">
        {isPending ? (
          <Center p="xl">
            <Loader />
          </Center>
        ) : data && data.total === 0 ? (
          <Stack align="center" gap="xs" p="xl">
            <Text fw={600} ta="center">
              No {query.status ? `${statusMeta(query.status).label.toLowerCase()} ` : ''}patients
              {query.q ? ` match "${query.q}"` : ''}
            </Text>
            {query.status && query.q && (
              <Text size="sm" c="dimmed" ta="center">
                The {statusMeta(query.status).label} filter is on. Try every status.
              </Text>
            )}
            <Group gap="xs" justify="center">
              {query.status && (
                <Button size="xs" onClick={() => update({ status: '' })}>
                  Search all statuses
                </Button>
              )}
              {query.q && (
                <Button variant="light" size="xs" onClick={() => update({ q: '' })}>
                  Clear search
                </Button>
              )}
            </Group>
          </Stack>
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
                  <SortHeader
                    icon={<IconUser size={15} />}
                    label="Patient"
                    field="name"
                    query={query}
                    onSort={onSort}
                  />
                  <SortHeader
                    icon={<IconCake size={15} />}
                    label="Date of birth"
                    field="dob"
                    query={query}
                    onSort={onSort}
                    desktopOnly
                  />
                  <SortHeader
                    icon={<IconCalendarEvent size={15} />}
                    label="Last visit"
                    field="last_visit"
                    query={query}
                    onSort={onSort}
                    desktopOnly
                  />
                  <SortHeader
                    icon={<IconActivity size={15} />}
                    label="Status"
                    field="status"
                    query={query}
                    onSort={onSort}
                  />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data?.items.map((p) => (
                  <Table.Tr
                    key={p.id}
                    onClick={() => openPatient(p.id)}
                    onKeyDown={(e) => e.key === 'Enter' && openPatient(p.id)}
                    tabIndex={0}
                    aria-label={`Open chart for ${p.first_name} ${p.last_name}`}
                    style={{ cursor: 'pointer' }}
                  >
                    <Table.Td>
                      <Text fw={600} c="bethesda.9">
                        {hl(`${p.last_name}, ${p.first_name}`)}
                      </Text>
                      <Text size="xs" c="dimmed" hiddenFrom="sm">
                        {hl(
                          `${formatDate(p.dob)} · ${ageFrom(p.dob)} yrs · ${sexMeta(p.sex).short}`,
                        )}
                      </Text>
                      {p.note_match && (
                        <Text size="xs" c="dimmed" lineClamp={2} maw={420} mt={2}>
                          <Text span fw={600} c="bethesda.7" inherit>
                            Note · {formatInstantDate(p.note_match.taken_at)}:{' '}
                          </Text>
                          <Highlight span inherit highlight={searchWords} color="yellow">
                            {excerpt(p.note_match.body, searchWords)}
                          </Highlight>
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td visibleFrom="sm" style={{ whiteSpace: 'nowrap' }}>
                      <Text size="sm">{hl(formatDate(p.dob))}</Text>
                      <Text size="xs" c="dimmed">
                        {hl(`${ageFrom(p.dob)} yrs`)} · {sexMeta(p.sex).label}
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
                      <Badge color={statusMeta(p.status).color} variant="light">
                        {hl(statusMeta(p.status).label)}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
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
