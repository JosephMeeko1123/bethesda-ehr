/**
 * Dashboard charts, each chosen for its data: ranked bars for categories, columns for ordered
 * bands (ages), and one split bar for parts of a whole (status, sex). Every mark carries its label
 * and count in text, so nothing depends on color alone.
 */
import { Box, Stack, Text, UnstyledButton } from '@mantine/core'
import { Link } from 'react-router'
import type { Tally } from '../api'
import classes from './charts.module.css'

const fill = (color: string) => `var(--mantine-color-${color.replace('.', '-')})`

/** The plainest view: each label with its number, largest first. */
export function CountList({
  items,
  linkTo,
  empty = 'Nothing recorded yet.',
}: {
  items: Tally[]
  linkTo?: (item: Tally) => string
  empty?: string
}) {
  if (!items.some((i) => i.count))
    return (
      <Text c="dimmed" size="sm">
        {empty}
      </Text>
    )
  return (
    <div className={classes.counts}>
      {items.map((item) => {
        const cells = (
          <>
            <Text size="sm" truncate title={item.label}>
              {item.label}
            </Text>
            <Text size="sm" fw={700} className={classes.number}>
              {item.count}
            </Text>
          </>
        )
        return linkTo ? (
          <UnstyledButton
            key={item.label}
            component={Link}
            to={linkTo(item)}
            className={`${classes.countRow} ${classes.link}`}
            aria-label={`${item.label}: ${item.count} patients. Show them`}
          >
            {cells}
          </UnstyledButton>
        ) : (
          <div key={item.label} className={classes.countRow}>
            {cells}
          </div>
        )
      })}
    </div>
  )
}

export function BarList({
  items,
  color,
  linkTo,
  empty = 'Nothing recorded yet.',
}: {
  items: Tally[]
  /** One color for every bar, or one per bar. */
  color: string | ((item: Tally) => string)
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
    <div className={classes.bars}>
      {items.map((item) => {
        const cells = (
          <>
            <Text size="sm" truncate title={item.label}>
              {item.label}
            </Text>
            <Box h={10} bg="gray.1" className={classes.track}>
              <Box
                h="100%"
                w={`${(item.count / max) * 100}%`}
                bg={fill(typeof color === 'string' ? color : color(item))}
                className={classes.bar}
              />
            </Box>
            <Text size="sm" fw={600} ta="right" className={classes.number}>
              {item.count}
            </Text>
          </>
        )
        return linkTo ? (
          <UnstyledButton
            key={item.label}
            component={Link}
            to={linkTo(item)}
            className={`${classes.barRow} ${classes.link}`}
            aria-label={`${item.label}: ${item.count} patients. Show them`}
          >
            {cells}
          </UnstyledButton>
        ) : (
          <div key={item.label} className={classes.barRow}>
            {cells}
          </div>
        )
      })}
    </div>
  )
}

/** Vertical columns for ordered bands such as ages: the count sits on each column. */
export function Columns({ items, color }: { items: Tally[]; color: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className={classes.columns}>
      {items.map((item) => (
        <div key={item.label} className={classes.column} title={`${item.label}: ${item.count}`}>
          <Text size="xs" fw={700} className={classes.number}>
            {item.count}
          </Text>
          <Box
            w="100%"
            h={`${Math.max(2, (item.count / max) * 100)}%`}
            bg={fill(color)}
            className={classes.columnBar}
          />
          <Text size="xs" c="dimmed" className={classes.columnLabel}>
            {item.label}
          </Text>
        </div>
      ))}
    </div>
  )
}

/** Parts of a whole on one bar (status, sex), with a legend that carries every number. */
export function SplitBar({
  items,
  colors,
  linkTo,
  columns = 1,
}: {
  items: Tally[]
  colors: string[]
  linkTo?: (item: Tally) => string
  /** Legend columns: one per row on a small card, side by side on a large one. */
  columns?: number
}) {
  const total = items.reduce((sum, i) => sum + i.count, 0)
  return (
    <Stack gap="sm">
      <div className={classes.split} aria-hidden>
        {items.map((item, i) =>
          item.count ? (
            <Box
              key={item.label}
              bg={fill(colors[i])}
              style={{ flexGrow: item.count }}
              className={classes.segment}
            />
          ) : null,
        )}
      </div>
      <div
        className={classes.legend}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {items.map((item, i) => {
          const share = total ? Math.round((item.count / total) * 100) : 0
          const cells = (
            <>
              <Box w={10} h={10} bg={fill(colors[i])} style={{ borderRadius: '50%' }} />
              <Text size="sm">{item.label}</Text>
              <Text size="sm" fw={700} className={classes.number}>
                {item.count}
              </Text>
              <Text size="xs" c="dimmed" className={classes.number}>
                {share}%
              </Text>
            </>
          )
          return linkTo ? (
            <UnstyledButton
              key={item.label}
              component={Link}
              to={linkTo(item)}
              className={`${classes.legendRow} ${classes.link}`}
              aria-label={`${item.label}: ${item.count} patients. Show them`}
            >
              {cells}
            </UnstyledButton>
          ) : (
            <div key={item.label} className={classes.legendRow}>
              {cells}
            </div>
          )
        })}
      </div>
    </Stack>
  )
}
