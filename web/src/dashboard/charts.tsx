/**
 * The dashboard's one chart: labeled horizontal bars. Every bar carries its label and count in
 * text, so nothing depends on color alone. One hue per chart, except status, whose hues match the
 * status badges everywhere else in the app.
 */
import { Box, Text, UnstyledButton } from '@mantine/core'
import { Link } from 'react-router'
import type { Tally } from '../api'
import classes from './charts.module.css'

const fill = (color: string) => `var(--mantine-color-${color.replace('.', '-')})`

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
