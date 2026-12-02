import { Button, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export function NotFound({ message = "We couldn't find that page." }: { message?: string }) {
  return (
    <Stack align="center" gap="sm" py={80}>
      <Title order={1} c="bethesda.5">
        404
      </Title>
      <Text c="dimmed">{message}</Text>
      <Button component={Link} to="/patients" variant="light">
        Back to patients
      </Button>
    </Stack>
  )
}
