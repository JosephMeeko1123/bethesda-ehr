function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function ageFrom(dob: string, today = new Date()): number {
  const birth = parseDate(dob)
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate())
  return today.getFullYear() - birth.getFullYear() - (hadBirthday ? 0 : 1)
}

export function formatDate(iso: string): string {
  return parseDate(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export function timeAgo(iso: string, today = new Date()): string {
  const days = Math.round((parseDate(iso).getTime() - today.setHours(0, 0, 0, 0)) / 86_400_000)
  if (Math.abs(days) < 30) return relative.format(days, 'day')
  if (Math.abs(days) < 365) return relative.format(Math.round(days / 30), 'month')
  return relative.format(Math.round(days / 365), 'year')
}

/** Local calendar date of a timestamp (a note written at 11 PM stays on that day). */
export function formatInstantDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** "Tue, Dec 1, 2026 · 10:53 PM": the same date style as the rest of the app, with time. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString(undefined, { weekday: 'short' })
  return `${day}, ${formatInstantDate(iso)} · ${formatTime(iso)}`
}

/** Current local time in the format a datetime-local input expects. */
export function localNow(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** A short window of text around the first matching word, for search results. */
export function excerpt(text: string, words: string[], radius = 50): string {
  const lower = text.toLowerCase()
  const index = Math.max(
    0,
    Math.min(...words.map((w) => lower.indexOf(w.toLowerCase())).filter((i) => i >= 0)),
  )
  const start = Math.max(0, index - radius)
  const end = Math.min(text.length, index + radius * 2)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`
}

/** A search typed as an exact date (03/14/1951, 1951-03-14, 03-14-1951), as "YYYY-MM-DD". */
export function exactDate(term: string): string | null {
  const t = term.trim()
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const us = t.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/)
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : us ? `${us[3]}-${us[1]}-${us[2]}` : null
}
