import { Avatar, Image, Modal, Stack, Text, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useEffect, useState } from 'react'

import type { Sex } from '../api'

const BACKGROUNDS = ['dbeafe', 'fde2e4', 'dcfce7', 'fef3c7', 'ede9fe', 'e0f2fe']
const v = (n: number[]) => n.map((i) => `variant${String(i).padStart(2, '0')}`)
/** Notionists hairstyles sorted by eye into clearly longer/feminine and shorter/masculine
 * styles; ambiguous ones are left out of both, so a picture never contradicts the chart. */
const HAIR: Record<Sex, string[]> = {
  female: v([2, 4, 8, 10, 23, 28, 36, 37, 39, 41, 45, 46, 47, 48, 57, 58, 59]),
  male: v([1, 3, 5, 6, 7, 12, 13, 15, 16, 17, 18, 19, 21, 22, 24, 25, 27, 31, 33, 34, 35, 38]),
}

/**
 * An illustrated portrait, the same for a patient every time (seeded by id). Generated in the
 * browser: no real person's face sits next to fictional medical records, and nothing is fetched.
 * Art: Notionists by Zoish, CC0 1.0, via DiceBear.
 */
const portraits = new Map<string, string>()
let art: Promise<(id: number, sex: Sex | null) => string> | null = null

/** The art is loaded once, on first use, so it stays out of the main bundle. */
function loadArt() {
  art ??= Promise.all([import('@dicebear/core'), import('@dicebear/notionists')]).then(
    ([{ createAvatar }, notionists]) =>
      (id: number, sex: Sex | null) =>
        createAvatar(notionists, {
          seed: String(id),
          backgroundColor: BACKGROUNDS,
          hair: (sex ? HAIR[sex] : [...HAIR.female, ...HAIR.male]) as never,
          beardProbability: sex === 'male' ? 30 : 0,
        }).toDataUri(),
  )
  return art
}

function usePortrait(id: number, sex: Sex | null) {
  const key = `${id}:${sex}`
  const [, setDrawn] = useState(0)
  useEffect(() => {
    if (portraits.has(key)) return
    let live = true
    loadArt().then((draw) => {
      portraits.set(key, draw(id, sex))
      if (live) setDrawn((n) => n + 1)
    })
    return () => {
      live = false
    }
  }, [key, id, sex])
  return portraits.get(key)
}

export function PatientAvatar({
  id,
  sex,
  name,
  size,
  zoomable,
  onZoom,
}: {
  id: number
  sex: Sex | null
  name: string
  size: number
  zoomable?: boolean
  onZoom?: (open: boolean) => void
}) {
  const src = usePortrait(id, sex)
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
