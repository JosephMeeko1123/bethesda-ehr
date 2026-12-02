import { AppShell, Burger, Group, NavLink, Stack, Text, ThemeIcon } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { NavLink as RouterLink, Outlet, useLocation } from 'react-router'
import { SearchBox } from './SearchBox'

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/patients', label: 'Patients' },
]

function Heart() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden>
      <path
        d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"
        fill="currentColor"
      />
    </svg>
  )
}

export function Layout() {
  const [opened, { toggle, close }] = useDisclosure()
  const { pathname } = useLocation()

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="md" gap="md" wrap="nowrap">
          <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menu" />
          <Group gap="xs" wrap="nowrap" w={{ sm: 196 }}>
            <ThemeIcon color="heart" radius="xl" size="md">
              <Heart />
            </ThemeIcon>
            <Text fw={700} size="lg" c="bethesda.9" visibleFrom="xs">
              Bethesda{' '}
              <Text span c="bethesda.5" inherit>
                EHR
              </Text>
            </Text>
          </Group>
          <SearchBox />
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        {links.map((link) => (
          <NavLink
            key={link.to}
            component={RouterLink}
            to={link.to}
            label={link.label}
            active={link.to === '/' ? pathname === '/' : pathname.startsWith(link.to)}
            onClick={close}
            fw={500}
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main bg="#f4f7fc">
        <Stack mih="calc(100dvh - 64px - 2 * var(--mantine-spacing-lg))" justify="space-between">
          <Outlet />
          <Text size="xs" c="dimmed" ta="center">
            © 2026 Joseph Meeko · Bethesda EHR demo · All patient data is fictional
          </Text>
        </Stack>
      </AppShell.Main>
    </AppShell>
  )
}
