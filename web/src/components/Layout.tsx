import {
  ActionIcon,
  AppShell,
  Burger,
  Button,
  Group,
  Image,
  NavLink,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core'
import { useDisclosure, useLocalStorage, useMediaQuery, useWindowEvent } from '@mantine/hooks'
import {
  IconHelpCircle,
  IconLayoutDashboard,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconPlus,
  IconUsers,
} from '@tabler/icons-react'
import { HelpContext, helpClosed } from '../help'
import { Link, NavLink as RouterLink, Outlet, useLocation } from 'react-router'
import { HelpModal } from './HelpModal'
import { SearchBox } from './SearchBox'

const links = [
  { to: '/', label: 'Dashboard', icon: IconLayoutDashboard },
  { to: '/patients', label: 'Patients', icon: IconUsers },
]

export function Layout() {
  const [opened, { toggle, close }] = useDisclosure()
  const [helpOpened, help] = useDisclosure()
  // Desktop only: the sidebar folds to an icon rail, and this browser remembers the choice.
  const [mini, setMini] = useLocalStorage({ key: 'bethesda.sidebar-mini', defaultValue: false })
  const desktop = useMediaQuery('(min-width: 48em)')
  const rail = mini && desktop
  useWindowEvent('keydown', (event) => {
    const typing =
      event.target instanceof HTMLElement && event.target.closest('input, textarea, select')
    if (event.key === '?' && !typing) help.open()
  })
  const { pathname, search } = useLocation()

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{
        width: { base: 220, sm: mini ? 68 : 220 },
        breakpoint: 'sm',
        collapsed: { mobile: !opened },
      }}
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
              <Text fw={600} fz={11} c="gray.6" lh={1} style={{ letterSpacing: 2 }}>
                EHR
              </Text>
            </Group>
          </Link>
          <SearchBox />
          <Button
            component={Link}
            to={{ pathname: '/patients/new', search: pathname === '/patients' ? search : '' }}
            leftSection={<IconPlus size={16} />}
            ml="auto"
            visibleFrom="sm"
          >
            New patient
          </Button>
          <ActionIcon
            component={Link}
            to="/patients/new"
            size="lg"
            hiddenFrom="sm"
            ml="auto"
            aria-label="New patient"
          >
            <IconPlus size={18} />
          </ActionIcon>
          <Tooltip label="Help and shortcuts (?)">
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              aria-label="Help"
              onClick={help.open}
            >
              <IconHelpCircle size={22} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </AppShell.Header>

      {/* inert while the phone drawer is closed, so its links aren't offscreen Tab stops */}
      <AppShell.Navbar p="sm" inert={!desktop && !opened}>
        <Stack gap={2} style={{ flex: 1 }}>
          {links.map(({ to, label, icon: Icon }) => (
            <Tooltip key={to} label={label} position="right" disabled={!rail}>
              <NavLink
                component={RouterLink}
                to={to}
                label={rail ? undefined : label}
                aria-label={label}
                leftSection={<Icon size={20} stroke={1.6} />}
                active={to === '/' ? pathname === '/' : pathname.startsWith(to)}
                onClick={close}
                fw={500}
                h={40} // same height with or without a label, so nothing moves on collapse
                style={{ borderRadius: 8 }}
              />
            </Tooltip>
          ))}
        </Stack>
        <Tooltip label={rail ? 'Expand sidebar' : 'Collapse sidebar'} position="right">
          <NavLink
            component="button"
            visibleFrom="sm"
            label={rail ? undefined : 'Collapse'}
            aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
            leftSection={
              rail ? (
                <IconLayoutSidebarLeftExpand size={20} stroke={1.6} />
              ) : (
                <IconLayoutSidebarLeftCollapse size={20} stroke={1.6} />
              )
            }
            onClick={() => setMini(!mini)}
            c="dimmed"
            h={40} // same height with or without a label, so nothing moves on collapse
            style={{ borderRadius: 8 }}
          />
        </Tooltip>
      </AppShell.Navbar>

      <AppShell.Main bg="#f4f7fc">
        <Stack mih="calc(100dvh - 64px - 2 * var(--mantine-spacing-lg))" justify="space-between">
          <HelpContext.Provider value={{ open: help.open, opened: helpOpened }}>
            <Outlet />
          </HelpContext.Provider>
          <Text size="xs" c="dimmed" ta="center">
            © 2026 Joseph Meeko · Bethesda EHR demo · All patient data is fictional
          </Text>
        </Stack>
        <HelpModal
          opened={helpOpened}
          onClose={() => {
            helpClosed.at = performance.now()
            help.close()
          }}
        />
      </AppShell.Main>
    </AppShell>
  )
}
