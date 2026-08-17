import { describe, expect, it } from 'vitest'
import {
  formatCount,
  formatDate,
  formatDateTime,
  formatMoney,
  formatPlace,
  formatRelativeTime,
  formatRoute,
  formatWeight,
  pluralize,
} from './format'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')

describe('formatDate / formatDateTime', () => {
  it('renders an ISO timestamp in UTC', () => {
    expect(formatDate('2024-06-12T09:30:00.000Z')).toBe('12 Jun 2024')
    expect(formatDateTime('2024-06-12T09:30:00.000Z')).toBe('12 Jun 2024, 09:30 UTC')
  })

  it('falls back to a dash for unparseable input', () => {
    expect(formatDate('not-a-date')).toBe('—')
    expect(formatDateTime('')).toBe('—')
  })
})

describe('formatRelativeTime', () => {
  it('describes the past', () => {
    expect(formatRelativeTime('2024-06-09T09:00:00.000Z', NOW)).toBe('3 days ago')
    expect(formatRelativeTime('2024-06-12T05:00:00.000Z', NOW)).toBe('4 hours ago')
  })

  it('describes the future', () => {
    expect(formatRelativeTime('2024-06-14T09:00:00.000Z', NOW)).toBe('in 2 days')
  })

  it('collapses sub-minute differences', () => {
    expect(formatRelativeTime('2024-06-12T09:00:30.000Z', NOW)).toBe('just now')
  })

  it('falls back to a dash for unparseable input', () => {
    expect(formatRelativeTime('nope', NOW)).toBe('—')
  })
})

describe('formatWeight', () => {
  it('uses kilograms below one tonne', () => {
    expect(formatWeight(940)).toBe('940 kg')
  })

  it('switches to tonnes at and above one tonne', () => {
    expect(formatWeight(1000)).toBe('1.0 t')
    expect(formatWeight(12_450)).toBe('12.5 t')
  })

  it('guards against non-finite input', () => {
    expect(formatWeight(Number.NaN)).toBe('—')
  })
})

describe('formatMoney', () => {
  it('renders whole euros from minor units', () => {
    expect(formatMoney(1_234_500)).toBe('€12,345')
  })

  it('guards against non-finite input', () => {
    expect(formatMoney(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('places and counts', () => {
  const rotterdam = { city: 'Rotterdam', region: 'South Holland', countryCode: 'NL' }
  const hamburg = { city: 'Hamburg', region: 'Hamburg', countryCode: 'DE' }

  it('formats a single place', () => {
    expect(formatPlace(rotterdam)).toBe('Rotterdam, NL')
  })

  it('formats a route', () => {
    expect(formatRoute(rotterdam, hamburg)).toBe('Rotterdam, NL → Hamburg, DE')
  })

  it('groups thousands in counts', () => {
    expect(formatCount(12345)).toBe('12,345')
  })

  it('pluralizes', () => {
    expect(pluralize(1, 'shipment')).toBe('1 shipment')
    expect(pluralize(4, 'shipment')).toBe('4 shipments')
    expect(pluralize(2, 'entry', 'entries')).toBe('2 entries')
  })
})
