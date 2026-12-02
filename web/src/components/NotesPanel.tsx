import {
  Alert,
  Button,
  Center,
  Chip,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
  Textarea,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { useInterval } from '@mantine/hooks'
import { IconArchive, IconClock } from '@tabler/icons-react'
import { useState, type FormEvent, type Ref } from 'react'
import { fieldErrors, useAddNote, useArchiveNote, useNotes, type Note } from '../api'
import { formatDateTime, localNow } from '../format'

function NoteItem({ note, patientId }: { note: Note; patientId: number }) {
  const [confirming, setConfirming] = useState(false)
  const archive = useArchiveNote(patientId)
  const archived = Boolean(note.archived_at)

  return (
    <Paper withBorder radius="md" p="sm" bg={archived ? 'gray.0' : undefined}>
      <Group justify="space-between" wrap="nowrap" mb={4} gap="xs">
        <Text size="xs" fw={600} c={archived ? 'dimmed' : 'bethesda.9'}>
          {formatDateTime(note.taken_at)}
          {archived && ` · Archived ${formatDateTime(note.archived_at!)}`}
        </Text>
        {!archived &&
          (confirming ? (
            <Group gap={4} wrap="nowrap">
              {archive.isError && (
                <Text size="xs" c="heart.8">
                  Couldn’t archive.
                </Text>
              )}
              <Button size="compact-xs" variant="default" onClick={() => setConfirming(false)}>
                Keep
              </Button>
              <Button
                size="compact-xs"
                color="dark"
                loading={archive.isPending}
                onClick={() => archive.mutate(note.id)}
              >
                {archive.isError ? 'Retry' : 'Archive'}
              </Button>
            </Group>
          ) : (
            <Tooltip label="Archive note">
              <UnstyledButton
                aria-label="Archive note"
                c="dimmed"
                onClick={() => setConfirming(true)}
              >
                <IconArchive size={16} />
              </UnstyledButton>
            </Tooltip>
          ))}
      </Group>
      <Text size="sm" c={archived ? 'dimmed' : undefined} style={{ whiteSpace: 'pre-wrap' }}>
        {note.body}
      </Text>
    </Paper>
  )
}

function NoteComposer({
  patientId,
  inputRef,
}: {
  patientId: number
  inputRef: Ref<HTMLTextAreaElement>
}) {
  const add = useAddNote(patientId)
  const [body, setBody] = useState('')
  const [customTime, setCustomTime] = useState<string | null>(null)
  const [clock, setClock] = useState(localNow)
  const [timeError, setTimeError] = useState('')
  const errors = fieldErrors(add.error)
  useInterval(() => setClock(localNow()), 15_000, { autoInvoke: true })
  const shownTime = customTime ?? clock

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (!body.trim()) return
    const when = customTime ? new Date(customTime) : new Date()
    if (customTime !== null && (!customTime || Number.isNaN(when.getTime())))
      return setTimeError('Enter a complete date and time')
    if (when.getTime() > Date.now() + 60_000)
      return setTimeError('Note time can’t be in the future')
    setTimeError('')
    add.mutate(
      { body, taken_at: when.toISOString() },
      {
        onSuccess: () => {
          setBody('')
          setCustomTime(null)
        },
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="xs">
        <Textarea
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.currentTarget.value)}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && submit()}
          placeholder="Write a note…"
          aria-label="New note"
          autosize
          minRows={3}
          maxLength={5000}
          error={errors.body}
        />
        <Group justify="space-between" align="flex-start" gap="xs">
          <Group gap="xs" align="flex-start">
            <TextInput
              type="datetime-local"
              value={shownTime}
              onChange={(e) => {
                setCustomTime(e.currentTarget.value)
                setTimeError('')
              }}
              max={clock}
              aria-label="Note time"
              size="xs"
              leftSection={<IconClock size={14} />}
              error={timeError || errors.taken_at}
            />
            <Chip
              size="xs"
              checked={customTime === null}
              onChange={() => setCustomTime(customTime === null ? clock : null)}
              title="When on, the note is stamped with the time you save it"
            >
              Now
            </Chip>
          </Group>
          <Button type="submit" disabled={!body.trim()} loading={add.isPending}>
            Add note
          </Button>
        </Group>
        {add.isError && !Object.keys(errors).length && !timeError && (
          <Alert color="heart" variant="light">
            Couldn’t save the note. Your text is still here; try again.
          </Alert>
        )}
      </Stack>
    </form>
  )
}

export function NotesPanel({
  patientId,
  inputRef,
}: {
  patientId: number
  inputRef: Ref<HTMLTextAreaElement>
}) {
  const [showArchived, setShowArchived] = useState(false)
  const { data: notes, isPending, isError } = useNotes(patientId, true)
  const visible = notes?.filter((n) => showArchived || !n.archived_at) ?? []
  const archivedCount = notes?.filter((n) => n.archived_at).length ?? 0

  return (
    <Stack gap="md">
      <NoteComposer patientId={patientId} inputRef={inputRef} />
      {isPending ? (
        <Center p="md">
          <Loader size="sm" />
        </Center>
      ) : isError ? (
        <Alert color="heart" variant="light">
          Couldn’t load notes.
        </Alert>
      ) : (
        <>
          {visible.length === 0 ? (
            <Text c="dimmed" ta="center" py="md">
              No notes yet.
            </Text>
          ) : (
            <Stack gap="xs">
              {visible.map((note) => (
                <NoteItem key={note.id} note={note} patientId={patientId} />
              ))}
            </Stack>
          )}
          {archivedCount > 0 && (
            <Button
              variant="subtle"
              color="gray"
              size="xs"
              onClick={() => setShowArchived((v) => !v)}
            >
              {showArchived ? 'Hide' : 'Show'} archived notes ({archivedCount})
            </Button>
          )}
        </>
      )}
    </Stack>
  )
}
