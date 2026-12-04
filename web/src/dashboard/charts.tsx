/**
 * Small, dependency-free charts for dashboard modules. Every mark carries its label and count in
 * text, so nothing depends on color alone, and each chart is one hue (magnitude, not identity).
 */
import { Box, Group, Stack, Text, Tooltip, UnstyledButton } from '@mantine/core'
import { Link } from 'react-router'
import type { Profile, Tally } from '../api'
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

/** Vertical bars for ordered bands (ages). Counts sit above each bar. */
export function Columns({ items, color }: { items: Tally[]; color: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <Group gap={8} align="flex-end" wrap="nowrap" h={150}>
      {items.map((item) => (
        <Tooltip key={item.label} label={`${item.label}: ${item.count}`}>
          <Stack gap={4} align="center" justify="flex-end" h="100%" style={{ flex: 1 }}>
            <Text size="xs" fw={600} className={classes.number}>
              {item.count}
            </Text>
            <Box
              w="100%"
              maw={44}
              h={`${Math.max(2, (item.count / max) * 100)}%`}
              bg={fill(color)}
              className={classes.column}
            />
            <Text size="xs" c="dimmed">
              {item.label}
            </Text>
          </Stack>
        </Tooltip>
      ))}
    </Group>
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

// Oregon towns the practice draws from (and its neighbors), so the map needs no geocoding service.
// A Map, not an object, so a city like "Constructor" can't match an inherited property.
const TOWNS = new Map<string, [number, number]>(
  Object.entries({
    albany: [44.6365, -123.1059],
    brownsville: [44.3932, -122.9848],
    corvallis: [44.5646, -123.262],
    'cottage grove': [43.7976, -123.0595],
    dallas: [44.9193, -123.317],
    eugene: [44.0521, -123.0868],
    halsey: [44.3826, -123.1084],
    harrisburg: [44.274, -123.1704],
    independence: [44.8512, -123.1868],
    jefferson: [44.719, -123.009],
    'junction city': [44.2193, -123.2051],
    keizer: [44.9901, -123.0262],
    lebanon: [44.5365, -122.907],
    monmouth: [44.8485, -123.234],
    philomath: [44.5401, -123.3676],
    salem: [44.9429, -123.0351],
    scio: [44.7051, -122.8495],
    'sweet home': [44.3976, -122.7362],
    springfield: [44.0462, -123.022],
    stayton: [44.8007, -122.794],
    silverton: [45.0051, -122.7834],
    woodburn: [45.1437, -122.8554],
  }),
)
const I5: [number, number][] = [
  [45.15, -122.86],
  [44.94, -123.0],
  [44.63, -123.05],
  [44.27, -123.11],
  [44.05, -123.05],
  [43.8, -123.05],
]

/** Where patients live: a bubble per town (area ∝ patients), drawn to scale with I-5 for bearings. */
export function PlaceMap({ places }: { places: Profile['places'] }) {
  const mapped = places
    .filter((p) => (p.state ?? 'OR').toUpperCase() === 'OR' && TOWNS.has(p.city.toLowerCase()))
    .map((p) => ({ ...p, at: TOWNS.get(p.city.toLowerCase())! }))
  const elsewhere =
    places.reduce((n, p) => n + p.count, 0) - mapped.reduce((n, p) => n + p.count, 0)
  if (!mapped.length)
    return (
      <Text c="dimmed" size="sm">
        No mapped towns yet.
      </Text>
    )

  // Fit the towns into a fixed 4:3 box at true scale: widen whichever span is short.
  const width = 400
  const height = 300
  const squeeze = Math.cos((44.5 * Math.PI) / 180) // a degree of longitude is shorter here
  const lats = mapped.map((p) => p.at[0])
  const lons = mapped.map((p) => p.at[1])
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2
  const midLon = (Math.min(...lons) + Math.max(...lons)) / 2
  const latSpan = Math.max(
    Math.max(...lats) - Math.min(...lats) + 0.3,
    ((Math.max(...lons) - Math.min(...lons) + 0.6) * squeeze * height) / width,
  )
  const lonSpan = (latSpan * width) / height / squeeze
  const x = (lon: number) => ((lon - midLon) / lonSpan + 0.5) * width
  const y = (lat: number) => (0.5 - (lat - midLat) / latSpan) * height
  // A label goes left of its bubble when it would run off the edge or into a neighbour on its right.
  const labelLeft = (p: (typeof mapped)[number]) =>
    x(p.at[1]) > width - 110 ||
    mapped.some(
      (q) =>
        x(q.at[1]) > x(p.at[1]) &&
        x(q.at[1]) - x(p.at[1]) < 110 &&
        Math.abs(y(q.at[0]) - y(p.at[0])) < 18,
    )
  const max = Math.max(...mapped.map((p) => p.count))
  const radius = (n: number) => 5 + 12 * Math.sqrt(n / max)

  return (
    <Stack gap={6}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Patients by town"
        className={classes.map}
      >
        <rect width={width} height={height} rx={12} fill="var(--mantine-color-bethesda-0)" />
        <polyline
          points={I5.map(([la, lo]) => `${x(lo)},${y(la)}`).join(' ')}
          fill="none"
          stroke="var(--mantine-color-gray-4)"
          strokeWidth={3}
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
        <text x={x(-123.0) + 6} y={14} fontSize={10} fill="var(--mantine-color-gray-6)">
          I-5
        </text>
        {mapped
          .sort((a, b) => b.count - a.count)
          .map((p) => (
            <Link key={p.city} to={`/patients?q=${encodeURIComponent(p.city)}`}>
              <title>{`${p.city}: ${p.count} patients`}</title>
              <circle
                cx={x(p.at[1])}
                cy={y(p.at[0])}
                r={radius(p.count)}
                fill="var(--mantine-color-bethesda-5)"
                fillOpacity={0.75}
                stroke="white"
                strokeWidth={2}
              />
              <text
                x={x(p.at[1]) + (labelLeft(p) ? -1 : 1) * (radius(p.count) + 4)}
                textAnchor={labelLeft(p) ? 'end' : 'start'}
                y={y(p.at[0]) + 4}
                fontSize={12}
                fontWeight={600}
                fill="var(--mantine-color-bethesda-9)"
              >
                {p.city} {p.count}
              </text>
            </Link>
          ))}
      </svg>
      {elsewhere > 0 && (
        <Text size="xs" c="dimmed">
          {elsewhere} {elsewhere === 1 ? 'patient lives' : 'patients live'} in towns not on this
          map.
        </Text>
      )}
    </Stack>
  )
}
