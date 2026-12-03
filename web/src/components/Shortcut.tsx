import { Box, Kbd } from '@mantine/core'

/** A key hint shown right on the control it triggers (hidden on phones, where there's no keyboard). */
export function Shortcut({ keys }: { keys: string[] }) {
  return (
    <Box
      component="span"
      visibleFrom="sm"
      style={{ display: 'inline-flex', gap: 2, opacity: 0.75 }}
    >
      {keys.map((key) => (
        <Kbd key={key} size="xs" fz={10} py={0}>
          {key}
        </Kbd>
      ))}
    </Box>
  )
}
