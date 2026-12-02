import { Alert, Badge, Card, Group, Loader, Stack, Table, Text, Title } from '@mantine/core'
import { usePatients, type Status } from '../api'
import { ageFrom, formatDate } from '../format'

const statusColor: Record<Status, string> = {
  active: 'teal',
  critical: 'heart',
  inactive: 'gray',
}

export function Patients() {
  const { data, isPending, isError } = usePatients({ page: 1, page_size: 20 })

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Patients</Title>
        {data && <Text c="dimmed">{data.total} total</Text>}
      </Group>

      {isError && <Alert color="heart">Couldn't load patients. Is the API running?</Alert>}

      <Card withBorder padding={0}>
        {isPending ? (
          <Group justify="center" p="xl">
            <Loader />
          </Group>
        ) : (
          <Table.ScrollContainer minWidth={560}>
            <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Age</Table.Th>
                  <Table.Th>Last visit</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data?.items.map((p) => (
                  <Table.Tr key={p.id}>
                    <Table.Td fw={500}>
                      {p.last_name}, {p.first_name}
                    </Table.Td>
                    <Table.Td>{ageFrom(p.dob)}</Table.Td>
                    <Table.Td>{p.last_visit ? formatDate(p.last_visit) : '—'}</Table.Td>
                    <Table.Td>
                      <Badge color={statusColor[p.status]} variant="light">
                        {p.status}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>
    </Stack>
  )
}
