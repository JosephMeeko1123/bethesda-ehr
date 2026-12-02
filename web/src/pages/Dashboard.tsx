import { Stack, Text, Title } from '@mantine/core'

export function Dashboard() {
  return (
    <Stack gap="xs">
      <Title order={2}>Dashboard</Title>
      <Text c="dimmed">Practice overview arrives in M5.</Text>
    </Stack>
  )
}
