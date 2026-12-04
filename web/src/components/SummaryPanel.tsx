import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Paper,
  Skeleton,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core'
import { IconAlertTriangle, IconSparkles } from '@tabler/icons-react'
import { useState } from 'react'
import { useSummary } from '../api'

/** The generated summary. It refreshes on its own whenever a note or the chart changes. */
const FALLBACK = {
  no_key: 'No Anthropic key is set, so a template wrote this.',
  unavailable: 'Claude didn’t answer in time, so a template wrote this.',
  incomplete: 'Claude’s reply was cut off or incomplete, so a template wrote this.',
}

export function SummaryPanel({ patientId }: { patientId: number }) {
  const { data, isPending, isError, isFetching, refetch } = useSummary(patientId)
  const [retried, setRetried] = useState(false)

  if (isPending)
    return (
      <Stack gap={8} aria-label="Writing summary">
        <Skeleton h={12} />
        <Skeleton h={12} />
        <Skeleton h={12} w="70%" />
      </Stack>
    )
  if (isError)
    return (
      <Alert color="heart" variant="light">
        <Group justify="space-between">
          <Text size="sm">Couldn’t load the summary.</Text>
          <Button size="xs" variant="default" onClick={() => refetch()}>
            Retry
          </Button>
        </Group>
      </Alert>
    )

  const ai = data.source === 'ai'
  const retryable = data.fallback_reason === 'unavailable' || data.fallback_reason === 'incomplete'
  const plural = (n: number) => (n === 1 ? '1 note' : `${n} notes`)
  return (
    <Stack gap="xs">
      <Paper withBorder radius="md" p="md">
        <Stack gap={8}>
          {data.narrative.split('\n').map((line) => {
            const [, label, text] = line.match(/^(Snapshot|Recent course|Follow-up): (.*)$/) ?? []
            return (
              <Text key={line} size="sm" lh={1.6}>
                {label ? (
                  <>
                    <Text span fw={700} c="bethesda.9" inherit>
                      {label}
                    </Text>{' '}
                    {text}
                  </>
                ) : (
                  line
                )}
              </Text>
            )
          })}
        </Stack>
      </Paper>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap={8} align="center" wrap="nowrap" style={{ flex: 1 }}>
          <Tooltip
            label={
              ai
                ? `Written by ${data.model}. AI can get details wrong.`
                : FALLBACK[data.fallback_reason ?? 'no_key']
            }
            multiline
            w={260}
          >
            <Badge
              variant="light"
              color={ai ? 'violet' : 'gray'}
              leftSection={ai && <IconSparkles size={12} />}
              tt="none"
              style={{ flexShrink: 0 }}
            >
              {ai ? 'Written by Claude' : 'Template summary'}
            </Badge>
          </Tooltip>
          <Text size="xs" c="dimmed" lh={1.3} style={{ flex: 1 }}>
            {ai
              ? `Read ${data.notes_sent < data.note_count ? `the latest ${plural(data.notes_sent)}` : plural(data.notes_sent)}, allergies, conditions and chart details`
              : `From ${plural(data.note_count)}`}
          </Text>
        </Group>
        {retryable && (
          <Button
            size="compact-xs"
            variant="default"
            loading={isFetching}
            onClick={() => {
              setRetried(true)
              refetch()
            }}
          >
            Try Claude again
          </Button>
        )}
        {!retryable && isFetching && <Loader size={14} />}
      </Group>
      {retryable && retried && !isFetching && (
        <Text size="xs" c="dimmed">
          Tried again. {FALLBACK[data.fallback_reason!]}
        </Text>
      )}
      {ai && (
        <Group gap={6} wrap="nowrap" px={10} py={6} bg="yellow.0" style={{ borderRadius: 8 }}>
          <IconAlertTriangle
            size={14}
            color="var(--mantine-color-yellow-8)"
            style={{ flexShrink: 0 }}
          />
          <Text size="xs" c="yellow.9">
            AI can get details wrong. Check the notes before acting on it.
          </Text>
        </Group>
      )}
    </Stack>
  )
}
