import { Avatar, Image, Modal, Stack, Text, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useEffect, useState } from 'react'

const BACKGROUNDS = ['dbeafe', 'fde2e4', 'dcfce7', 'fef3c7', 'ede9fe', 'e0f2fe']

/**
 * An illustrated portrait, the same for a patient every time (seeded by id). Generated in the
 * browser: no real person's face sits next to fictional medical records, and nothing is fetched.
 * Art: Notionists by Zoish, CC0 1.0, via DiceBear.
 */
const portraits = new Map<number, string>()
let art: Promise<(id: number) => string> | null = null

/** The art is loaded once, on first use, so it stays out of the main bundle. */
function loadArt() {
  art ??= Promise.all([import('@dicebear/core'), import('@dicebear/notionists')]).then(
    ([{ createAvatar }, notionists]) =>
      (id: number) =>
        createAvatar(notionists, { seed: String(id), backgroundColor: BACKGROUNDS }).toDataUri(),
  )
  return art
}

function usePortrait(id: number) {
  const [, setDrawn] = useState(0)
  useEffect(() => {
    if (portraits.has(id)) return
    let live = true
    loadArt().then((draw) => {
      portraits.set(id, draw(id))
      if (live) setDrawn((n) => n + 1)
    })
    return () => {
      live = false
    }
  }, [id])
  return portraits.get(id)
}

export function PatientAvatar({
  id,
  name,
  size,
  zoomable,
  onZoom,
}: {
  id: number
  name: string
  size: number
  zoomable?: boolean
  onZoom?: (open: boolean) => void
}) {
  const src = usePortrait(id)
  const [opened, zoom] = useDisclosure(false, {
    onOpen: () => onZoom?.(true),
    onClose: () => onZoom?.(false),
  })
  const avatar = <Avatar src={src} alt="" size={size} radius="xl" color="bethesda" />
  if (!zoomable) return avatar
  return (
    <>
      <UnstyledButton
        onClick={zoom.open}
        aria-label={`View ${name}'s picture`}
        style={{ borderRadius: '50%' }}
      >
        {avatar}
      </UnstyledButton>
      <Modal
        opened={opened}
        onClose={zoom.close}
        size="auto"
        centered
        withCloseButton={false}
        radius="lg"
      >
        <Stack align="center" gap="xs">
          <Image src={src} alt={`Illustrated picture of ${name}`} w={260} h={260} radius="50%" />
          <Text fw={600}>{name}</Text>
          <Text size="xs" c="dimmed">
            Illustration (all patients are fictional)
          </Text>
        </Stack>
      </Modal>
    </>
  )
}
