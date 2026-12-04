/**
 * Small, dependency-free charts for dashboard modules. Every mark carries its label and count in
 * text, so nothing depends on color alone, and each chart is one hue (magnitude, not identity).
 */
import { Box, Group, Stack, Text, Tooltip, UnstyledButton } from '@mantine/core'
import { Link } from 'react-router'
import type { Tally } from '../api'
import classes from './charts.module.css'

const fill = (color: string) => `var(--mantine-color-${color.replace('.', '-')})`

/** Horizontal bars, largest first. Each row can open the matching patient search. */
export function BarList({
  items,
  color,
  linkTo,
  empty = 'Nothing recorded yet.',
}: {
  items: Tally[]
  color: string
  linkTo?: (item: Tally) => string
  empty?: string
}) {
  const max = Math.max(1, ...items.map((i) => i.count))
  if (!items.some((i) => i.count))
    return (
      <Text c="dimmed" size="sm">
        {empty}
      </Text>
    )
  return (
    <Stack gap={6}>
      {items.map((item) => {
        const row = (
          <Group gap="sm" wrap="nowrap" className={linkTo ? classes.row : undefined}>
            <Text size="sm" w={120} truncate title={item.label}>
              {item.label}
            </Text>
            <Box style={{ flex: 1 }} h={10} bg="gray.1" className={classes.track}>
              <Box
                h="100%"
                w={`${(item.count / max) * 100}%`}
                bg={fill(color)}
                className={classes.bar}
              />
            </Box>
            <Text size="sm" fw={600} w={28} ta="right" className={classes.number}>
              {item.count}
            </Text>
          </Group>
        )
        return linkTo ? (
          <UnstyledButton
            key={item.label}
            component={Link}
            to={linkTo(item)}
            aria-label={`${item.label}: ${item.count} patients. Show them`}
          >
            {row}
          </UnstyledButton>
        ) : (
          <Box key={item.label}>{row}</Box>
        )
      })}
    </Stack>
  )
}

/** One bar split into parts (e.g. female / male), with a legend that carries the numbers. */
export function SplitBar({ items, colors }: { items: Tally[]; colors: string[] }) {
  const total = items.reduce((sum, i) => sum + i.count, 0) || 1
  const shown = items.filter((i) => i.count)
  return (
    <Stack gap="sm">
      <Group gap={2} wrap="nowrap" h={14}>
        {shown.map((item) => (
          <Tooltip key={item.label} label={`${item.label}: ${item.count}`}>
            <Box
              h="100%"
              w={`${(item.count / total) * 100}%`}
              bg={fill(colors[items.indexOf(item)])}
              className={classes.segment}
            />
          </Tooltip>
        ))}
      </Group>
      <Group gap="lg">
        {items.map((item, i) => (
          <Group key={item.label} gap={6} wrap="nowrap">
            <Box w={10} h={10} bg={fill(colors[i])} style={{ borderRadius: 3 }} />
            <Text size="sm">
              {item.label}{' '}
              <Text span fw={700} className={classes.number}>
                {item.count}
              </Text>{' '}
              <Text span c="dimmed" size="xs">
                {Math.round((item.count / total) * 100)}%
              </Text>
            </Text>
          </Group>
        ))}
      </Group>
    </Stack>
  )
}
