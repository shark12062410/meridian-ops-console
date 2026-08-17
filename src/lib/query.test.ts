import { describe, expect, it } from 'vitest'
import type { Shipment, ShipmentQuery } from '../domain/types'
import { createShipments } from '../data/seed'
import {
  DEFAULT_SORT,
  EMPTY_QUERY,
  applyQuery,
  filterShipments,
  isLate,
  isQueryActive,
  matchesSearch,
  normalizeText,
  sortShipments,
  toggleInList,
} from './query'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')
const SHIPMENTS = createShipments({ count: 150, seed: 4242, now: NOW })

function queryWith(overrides: Partial<ShipmentQuery>): ShipmentQuery {
  return { ...EMPTY_QUERY, ...overrides }
}

function makeShipment(overrides: Partial<Shipment>): Shipment {
  const base = SHIPMENTS[0]
  if (!base) throw new Error('fixture set is empty')
  return { ...base, ...overrides }
}

describe('normalizeText', () => {
  it('folds case, whitespace and diacritics', () => {
    expect(normalizeText('  Gdańsk ')).toBe('gdansk')
    expect(normalizeText('Montréal')).toBe('montreal')
  })
})

describe('matchesSearch', () => {
  const shipment = makeShipment({
    reference: 'MRD-10001',
    customer: 'Northwind Traders',
    carrier: 'Atlas Freight',
    origin: { city: 'Rotterdam', region: 'South Holland', countryCode: 'NL' },
    destination: { city: 'Gdańsk', region: 'Pomerania', countryCode: 'PL' },
  })

  it('matches an empty search', () => {
    expect(matchesSearch(shipment, '   ')).toBe(true)
  })

  it('matches across reference, customer, carrier and route', () => {
    expect(matchesSearch(shipment, 'mrd-10001')).toBe(true)
    expect(matchesSearch(shipment, 'northwind')).toBe(true)
    expect(matchesSearch(shipment, 'atlas')).toBe(true)
    expect(matchesSearch(shipment, 'pomerania')).toBe(true)
  })

  it('requires every whitespace-separated term to match', () => {
    expect(matchesSearch(shipment, 'atlas rotterdam')).toBe(true)
    expect(matchesSearch(shipment, 'atlas hamburg')).toBe(false)
  })

  it('ignores diacritics in both the record and the term', () => {
    expect(matchesSearch(shipment, 'gdansk')).toBe(true)
    expect(matchesSearch(shipment, 'Gdańsk')).toBe(true)
  })
})

describe('isLate', () => {
  it('flags overdue shipments that are still in play', () => {
    const shipment = makeShipment({ status: 'in_transit', promisedAt: '2024-06-10T00:00:00.000Z' })
    expect(isLate(shipment, NOW)).toBe(true)
  })

  it('does not flag shipments that are still within their window', () => {
    const shipment = makeShipment({ status: 'in_transit', promisedAt: '2024-06-20T00:00:00.000Z' })
    expect(isLate(shipment, NOW)).toBe(false)
  })

  it('does not flag terminal shipments', () => {
    for (const status of ['delivered', 'cancelled'] as const) {
      const shipment = makeShipment({ status, promisedAt: '2024-06-01T00:00:00.000Z' })
      expect(isLate(shipment, NOW)).toBe(false)
    }
  })
})

describe('filterShipments', () => {
  it('returns everything for the empty query', () => {
    expect(filterShipments(SHIPMENTS, EMPTY_QUERY, NOW)).toHaveLength(SHIPMENTS.length)
  })

  it('treats an empty status list as no constraint', () => {
    const filtered = filterShipments(SHIPMENTS, queryWith({ statuses: [] }), NOW)
    expect(filtered).toHaveLength(SHIPMENTS.length)
  })

  it('unions the selected statuses', () => {
    const filtered = filterShipments(SHIPMENTS, queryWith({ statuses: ['held', 'draft'] }), NOW)
    expect(filtered.length).toBeGreaterThan(0)
    expect(filtered.every((s) => s.status === 'held' || s.status === 'draft')).toBe(true)
  })

  it('intersects status and service level constraints', () => {
    const filtered = filterShipments(
      SHIPMENTS,
      queryWith({ statuses: ['in_transit'], serviceLevels: ['critical'] }),
      NOW,
    )
    expect(filtered.every((s) => s.status === 'in_transit' && s.serviceLevel === 'critical')).toBe(
      true,
    )
  })

  it('narrows to late shipments only', () => {
    const filtered = filterShipments(SHIPMENTS, queryWith({ lateOnly: true }), NOW)
    expect(filtered.length).toBeGreaterThan(0)
    expect(filtered.every((s) => isLate(s, NOW))).toBe(true)
  })

  it('never mutates the source collection', () => {
    const snapshot = SHIPMENTS.slice()
    filterShipments(SHIPMENTS, queryWith({ statuses: ['held'] }), NOW)
    expect(SHIPMENTS).toEqual(snapshot)
  })
})

describe('sortShipments', () => {
  it('orders by promised date ascending by default', () => {
    const sorted = sortShipments(SHIPMENTS, DEFAULT_SORT)
    const times = sorted.map((s) => Date.parse(s.promisedAt))
    expect(times).toEqual(times.slice().sort((a, b) => a - b))
  })

  it('reverses for descending', () => {
    const asc = sortShipments(SHIPMENTS, { field: 'weightKg', direction: 'asc' })
    const desc = sortShipments(SHIPMENTS, { field: 'weightKg', direction: 'desc' })
    expect(desc.map((s) => s.weightKg)).toEqual(asc.map((s) => s.weightKg).reverse())
  })

  it('orders status by workflow position rather than alphabetically', () => {
    const sorted = sortShipments(SHIPMENTS, { field: 'status', direction: 'asc' })
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    expect(first?.status).toBe('draft')
    expect(last?.status).toBe('cancelled')
  })

  it('breaks ties on reference so the order is total', () => {
    const shipments = [
      makeShipment({ reference: 'MRD-30002', carrier: 'Atlas Freight' }),
      makeShipment({ reference: 'MRD-30001', carrier: 'Atlas Freight' }),
      makeShipment({ reference: 'MRD-30003', carrier: 'Atlas Freight' }),
    ]
    const sorted = sortShipments(shipments, { field: 'carrier', direction: 'asc' })
    expect(sorted.map((s) => s.reference)).toEqual(['MRD-30001', 'MRD-30002', 'MRD-30003'])
  })

  it('returns a new array and leaves the input untouched', () => {
    const input = SHIPMENTS.slice(0, 5)
    const snapshot = input.slice()
    const sorted = sortShipments(input, { field: 'reference', direction: 'desc' })
    expect(sorted).not.toBe(input)
    expect(input).toEqual(snapshot)
  })
})

describe('applyQuery', () => {
  it('filters before sorting', () => {
    const result = applyQuery(
      SHIPMENTS,
      queryWith({ statuses: ['in_transit'], sort: { field: 'reference', direction: 'asc' } }),
      NOW,
    )
    expect(result.every((s) => s.status === 'in_transit')).toBe(true)
    expect(result.map((s) => s.reference)).toEqual(
      result.map((s) => s.reference).sort((a, b) => a.localeCompare(b)),
    )
  })
})

describe('toggleInList', () => {
  it('adds a missing value and removes a present one', () => {
    expect(toggleInList(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleInList(['a', 'b'], 'a')).toEqual(['b'])
  })

  it('does not mutate the input', () => {
    const list = ['a']
    toggleInList(list, 'b')
    expect(list).toEqual(['a'])
  })
})

describe('isQueryActive', () => {
  it('is false for the empty query', () => {
    expect(isQueryActive(EMPTY_QUERY)).toBe(false)
    expect(isQueryActive(queryWith({ search: '   ' }))).toBe(false)
  })

  it('is true once any constraint is set', () => {
    expect(isQueryActive(queryWith({ search: 'atlas' }))).toBe(true)
    expect(isQueryActive(queryWith({ statuses: ['held'] }))).toBe(true)
    expect(isQueryActive(queryWith({ serviceLevels: ['critical'] }))).toBe(true)
    expect(isQueryActive(queryWith({ lateOnly: true }))).toBe(true)
  })
})
