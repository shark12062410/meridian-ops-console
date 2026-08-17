import type { Place } from '../domain/types'

/**
 * Formatting helpers.
 *
 * Every formatter pins an explicit locale. The console is used by dispatchers
 * across several regions and we would rather everyone read the same string than
 * have timestamps silently reshuffle with the host machine's settings.
 */
const LOCALE = 'en-GB'

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })

const integerFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

const tonneFormatter = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const moneyFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export function formatDate(iso: string): string {
  const value = Date.parse(iso)
  return Number.isNaN(value) ? '—' : dateFormatter.format(value)
}

export function formatDateTime(iso: string): string {
  const value = Date.parse(iso)
  return Number.isNaN(value) ? '—' : `${dateTimeFormatter.format(value)} UTC`
}

const RELATIVE_UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * 24 * 60 * 60 * 1000],
  ['month', 30 * 24 * 60 * 60 * 1000],
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000],
]

/**
 * Renders `iso` relative to `now`, e.g. `3 days ago` or `in 5 hours`.
 * Anything under a minute collapses to `just now`.
 */
export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const value = Date.parse(iso)
  if (Number.isNaN(value)) return '—'

  const deltaMs = value - now
  const magnitude = Math.abs(deltaMs)

  for (const [unit, unitMs] of RELATIVE_UNITS) {
    if (magnitude >= unitMs) {
      return relativeFormatter.format(Math.round(deltaMs / unitMs), unit)
    }
  }
  return 'just now'
}

export function formatWeight(weightKg: number): string {
  if (!Number.isFinite(weightKg)) return '—'
  if (weightKg >= 1000) {
    return `${tonneFormatter.format(weightKg / 1000)} t`
  }
  return `${integerFormatter.format(weightKg)} kg`
}

export function formatMoney(cents: number): string {
  if (!Number.isFinite(cents)) return '—'
  return moneyFormatter.format(cents / 100)
}

export function formatCount(value: number): string {
  return integerFormatter.format(value)
}

export function formatPlace(place: Place): string {
  return `${place.city}, ${place.countryCode}`
}

export function formatRoute(origin: Place, destination: Place): string {
  return `${formatPlace(origin)} → ${formatPlace(destination)}`
}

/** `pluralize(1, 'shipment')` → `1 shipment`; `pluralize(3, 'shipment')` → `3 shipments`. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`
}
