import type { PatientRow } from './api'
import { ageFrom, exactDate, formatDate, timeAgo } from './format'
import { sexMeta, statusMeta } from './labels'

/** The words to highlight for a search: an exact date becomes the date as displayed. */
export function searchTerms(q: string): string[] {
  const date = exactDate(q)
  return date ? [formatDate(date)] : q.replace(/,/g, ' ').split(/\s+/).filter(Boolean)
}

const has = (text: string | null | undefined, word: string) =>
  !!text && text.toLowerCase().includes(word.toLowerCase())

/**
 * When a patient matched through a field the table doesn't show (email, city, allergy, ...),
 * name that field so the result explains itself. Notes are explained by the API instead.
 */
export function hiddenMatch(
  p: PatientRow,
  words: string[],
): { label: string; value: string; highlight: string[] } | null {
  const shown = [
    `${p.last_name}, ${p.first_name}`,
    formatDate(p.dob),
    `${ageFrom(p.dob)} yrs`,
    sexMeta(p.sex).label,
    statusMeta(p.status).label,
    p.last_visit ? `${formatDate(p.last_visit)} ${timeAgo(p.last_visit)}` : '',
  ].join(' ')
  const hidden: [string, string | null][] = [
    ['Email', p.email],
    ['Phone', p.phone],
    ['Street', p.address_line],
    ['City', p.city],
    ['State', p.state],
    ['ZIP', p.postal_code],
    ['Blood type', p.blood_type],
    ['Allergies', p.allergies.join(', ')],
    ['Conditions', p.conditions.join(', ')],
  ]
  for (const word of words.filter((w) => !has(shown, w))) {
    const found = hidden.find(([, value]) => has(value, word))
    if (found) {
      const items = found[1]!.split(', ')
      const value = items.length > 1 ? items.find((item) => has(item, word))! : found[1]!
      return { label: found[0], value, highlight: [word] }
    }
    // Digits typed without punctuation: find them inside the formatted phone ("5550176" → "555-0176").
    const digits = word.replace(/\D/g, '')
    const span =
      digits.length >= 3 ? p.phone?.match(new RegExp(digits.split('').join('\\D*'))) : null
    if (span) return { label: 'Phone', value: p.phone!, highlight: [span[0]] }
  }
  return null
}
