import { CloseButton, Loader, TextInput, Tooltip } from '@mantine/core'
import { useDebouncedCallback, useHotkeys, useMediaQuery } from '@mantine/hooks'
import { useIsFetching } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

function SearchIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export function SearchBox() {
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const onList = pathname.startsWith('/patients')
  const urlQuery = onList ? (params.get('q') ?? '') : ''
  const [value, setValue] = useState(urlQuery)
  const [syncedQuery, setSyncedQuery] = useState(urlQuery)
  const [typing, setTyping] = useState(false)
  const fetching = useIsFetching({ queryKey: ['patients'] }) > 0
  const input = useRef<HTMLInputElement>(null)
  const compact = useMediaQuery('(max-width: 36em)')

  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery)
    setValue(urlQuery)
  }

  const search = useDebouncedCallback((term: string) => {
    setTyping(false)
    const next = new URLSearchParams(onList ? params : undefined)
    if (term) next.set('q', term)
    else next.delete('q')
    next.delete('page')
    navigate({ pathname: '/patients', search: next.toString() }, { replace: onList })
  }, 250)

  const change = (text: string) => {
    setValue(text)
    setTyping(true)
    search(text.trim())
  }

  // Not while a dialog (a patient chart, Help) is open: search sits behind it, and typing
  // there would navigate away from an unsaved chart.
  const focusSearch = () => !document.querySelector('[role="dialog"]') && input.current?.focus()
  useHotkeys([
    ['/', focusSearch],
    ['mod+K', focusSearch],
  ])

  return (
    <Tooltip label="Search patients (/ or ⌘/Ctrl K)" openDelay={600} position="bottom-start">
      <TextInput
        ref={input}
        value={value}
        onChange={(e) => change(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Escape' && (change(''), input.current?.blur())}
        placeholder={
          compact ? 'Search patients' : 'Search patients by anything: name, date, phone, note…'
        }
        aria-label="Search patients"
        leftSection={<SearchIcon />}
        rightSection={
          typing || (fetching && onList) ? (
            <Loader size={14} aria-label="Searching" />
          ) : value ? (
            <CloseButton
              size="sm"
              aria-label="Clear search"
              onClick={() => {
                change('')
                input.current?.focus()
              }}
            />
          ) : null
        }
        radius="xl"
        w="100%"
        maw={440}
      />
    </Tooltip>
  )
}
