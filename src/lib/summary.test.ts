import { describe, expect, it } from 'vitest'
import type { Shipment } from '../domain/types'
import { createShipments } from '../data/seed'
import { formatRate, summarize } from './summary'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')
const HOUR = 60 * 60 * 1000

function shipment(overrides: Partial<Shipment>): Shipment {
  const base = createShipments({ count: 1, seed: 5, now: NOW })[0]
  if (!base) throw new Error('fixture set is empty')
  return { ...base, events: [], ...overrides }
}

describe('summarize', () => {
  it('handles an empty collection', () => {
    const summary = summarize([], NOW)
    expect(summary.total).toBe(0)
    expect(summary.late).toBe(0)
    expect(summary.atRisk).toBe(0)
    expect(summary.onTimeRate).toBeNull()
    expect(summary.byStatus.in_transit).toBe(0)
  })

  it('counts every status, including ones with no members', () => {
    const summary = summarize(
      [
        shipment({ status: 'in_transit' }),
        shipment({ status: 'in_transit' }),
        shipment({ status: 'held' }),
      ],
      NOW,
    )
    expect(summary.byStatus.in_transit).toBe(2)
    expect(summary.byStatus.held).toBe(1)
    expect(summary.byStatus.cancelled).toBe(0)
    expect(summary.total).toBe(3)
  })

  it('separates late from at-risk without double counting', () => {
    const summary = summarize(
      [
        shipment({ status: 'in_transit', promisedAt: new Date(NOW - 5 * HOUR).toISOString() }),
        shipment({ status: 'booked', promisedAt: new Date(NOW + 6 * HOUR).toISOString() }),
        shipment({ status: 'booked', promisedAt: new Date(NOW + 72 * HOUR).toISOString() }),
      ],
      NOW,
    )
    expect(summary.late).toBe(1)
    expect(summary.atRisk).toBe(1)
  })

  it('ignores terminal shipments when counting late and at-risk', () => {
    const summary = summarize(
      [
        shipment({ status: 'delivered', promisedAt: new Date(NOW - 40 * HOUR).toISOString() }),
        shipment({ status: 'cancelled', promisedAt: new Date(NOW - 40 * HOUR).toISOString() }),
      ],
      NOW,
    )
    expect(summary.late).toBe(0)
    expect(summary.atRisk).toBe(0)
  })

  it('sums weight and declared value', () => {
    const summary = summarize(
      [
        shipment({ weightKg: 1200, declaredValueCents: 50_000 }),
        shipment({ weightKg: 800, declaredValueCents: 25_000 }),
      ],
      NOW,
    )
    expect(summary.totalWeightKg).toBe(2000)
    expect(summary.declaredValueCents).toBe(75_000)
  })

  it('computes on-time rate from the delivery event, not the status alone', () => {
    const onTime = shipment({
      status: 'delivered',
      promisedAt: new Date(NOW).toISOString(),
      events: [
        {
          id: 'a',
          kind: 'delivered',
          at: new Date(NOW - 2 * HOUR).toISOString(),
          note: 'Delivered',
        },
      ],
    })
    const overdue = shipment({
      status: 'delivered',
      promisedAt: new Date(NOW).toISOString(),
      events: [
        {
          id: 'b',
          kind: 'delivered',
          at: new Date(NOW + 2 * HOUR).toISOString(),
          note: 'Delivered',
        },
      ],
    })
    expect(summarize([onTime, overdue], NOW).onTimeRate).toBe(0.5)
  })

  it('reports null rather than zero when nothing has been delivered', () => {
    expect(summarize([shipment({ status: 'booked' })], NOW).onTimeRate).toBeNull()
  })

  it('agrees with the collection length across generated data', () => {
    const shipments = createShipments({ count: 150, seed: 77, now: NOW })
    const summary = summarize(shipments, NOW)
    const counted = Object.values(summary.byStatus).reduce((sum, n) => sum + n, 0)
    expect(counted).toBe(shipments.length)
  })
})

describe('formatRate', () => {
  it('renders a percentage', () => {
    expect(formatRate(0.8421)).toBe('84%')
    expect(formatRate(1)).toBe('100%')
  })

  it('renders a dash for an empty sample', () => {
    expect(formatRate(null)).toBe('—')
  })
})
