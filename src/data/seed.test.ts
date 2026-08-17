import { describe, expect, it } from 'vitest'
import { SERVICE_LEVELS, SHIPMENT_STATUSES } from '../domain/types'
import { createShipments } from './seed'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')

describe('createShipments', () => {
  it('generates the requested number of records', () => {
    expect(createShipments({ count: 7, now: NOW })).toHaveLength(7)
  })

  it('is deterministic for a given seed and clock', () => {
    const first = createShipments({ count: 40, seed: 99, now: NOW })
    const second = createShipments({ count: 40, seed: 99, now: NOW })
    expect(first).toEqual(second)
  })

  it('varies with the seed', () => {
    const first = createShipments({ count: 40, seed: 1, now: NOW })
    const second = createShipments({ count: 40, seed: 2, now: NOW })
    expect(first).not.toEqual(second)
  })

  it('assigns unique ids and references', () => {
    const shipments = createShipments({ count: 120, now: NOW })
    expect(new Set(shipments.map((s) => s.id)).size).toBe(120)
    expect(new Set(shipments.map((s) => s.reference)).size).toBe(120)
  })

  it('only uses known statuses and service levels', () => {
    for (const shipment of createShipments({ count: 200, now: NOW })) {
      expect(SHIPMENT_STATUSES).toContain(shipment.status)
      expect(SERVICE_LEVELS).toContain(shipment.serviceLevel)
    }
  })

  it('keeps timestamps ordered and inside the clock window', () => {
    for (const shipment of createShipments({ count: 200, now: NOW })) {
      const createdAt = Date.parse(shipment.createdAt)
      const updatedAt = Date.parse(shipment.updatedAt)
      expect(createdAt).toBeLessThanOrEqual(updatedAt)
      expect(updatedAt).toBeLessThanOrEqual(NOW)
      expect(Date.parse(shipment.promisedAt)).toBeGreaterThan(createdAt)
    }
  })

  it('orders every shipment event chronologically', () => {
    for (const shipment of createShipments({ count: 120, now: NOW })) {
      const times = shipment.events.map((event) => Date.parse(event.at))
      expect(times).toEqual(times.slice().sort((a, b) => a - b))
      expect(times.length).toBeGreaterThan(0)
    }
  })

  it('never routes a shipment to its own origin city', () => {
    for (const shipment of createShipments({ count: 200, now: NOW })) {
      expect(shipment.destination.city).not.toBe(shipment.origin.city)
    }
  })

  it('gives draft shipments a single creation event', () => {
    const drafts = createShipments({ count: 200, now: NOW }).filter((s) => s.status === 'draft')
    expect(drafts.length).toBeGreaterThan(0)
    for (const draft of drafts) {
      expect(draft.events).toHaveLength(1)
      expect(draft.events[0]?.kind).toBe('created')
    }
  })

  it('ends delivered shipments with a delivery event', () => {
    const delivered = createShipments({ count: 200, now: NOW }).filter(
      (s) => s.status === 'delivered',
    )
    expect(delivered.length).toBeGreaterThan(0)
    for (const shipment of delivered) {
      expect(shipment.events.at(-1)?.kind).toBe('delivered')
    }
  })
})
