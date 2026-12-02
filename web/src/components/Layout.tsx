import {
  ActionIcon,
  AppShell,
  Burger,
  Group,
  Image,
  NavLink,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core'
import { useDisclosure, useWindowEvent } from '@mantine/hooks'
import { IconHelpCircle } from '@tabler/icons-react'
import { Link, NavLink as RouterLink, Outlet, useLocation } from 'react-router'
import { HelpModal } from './HelpModal'
import { SearchBox } from './SearchBox'

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/patients', label: 'Patients' },
]

export function Layout() {
  const [opened, { toggle, close }] = useDisclosure()
  const [helpOpened, help] = useDisclosure()
  useWindowEvent('keydown', (event) => {
    const typing =
      event.target instanceof HTMLElement && event.target.closest('input, textarea, select')
    if (event.key === '?' && !typing) help.open()
  })
  const { pathname } = useLocation()

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="md" gap="lg" wrap="nowrap">
          <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menu" />
          <Link
            to="/"
            aria-label="Bethesda EHR home"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              flexShrink: 0,
            }}
          >
            <Image src="/icon.svg" alt="" h={36} w={36} />
            <Group gap={6} align="baseline" wrap="nowrap" visibleFrom="xs" w={{ sm: 158 }}>
              <Text ff="heading" fw={800} fz={21} c="bethesda.9" lh={1}>
                Bethesda
              </Text>
              <Text fw={700} fz={11} c="bethesda.5" lh={1} style={{ letterSpacing: 2 }}>
                EHR
              </Text>
            </Group>
          </Link>
          <SearchBox />
          <Tooltip label="Help and shortcuts (?)">
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              ml="auto"
              aria-label="Help"
              onClick={help.open}
            >
              <IconHelpCircle size={22} />
            </ActionIcon>
          </Tooltip>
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
        <HelpModal opened={helpOpened} onClose={help.close} />
      </AppShell.Main>
    </AppShell>
  )
}
