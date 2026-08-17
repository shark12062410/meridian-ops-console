import { describe, expect, it } from 'vitest'
import { EMPTY_QUERY } from '../lib/query'
import type { Shipment } from '../domain/types'
import { ApiError, createShipmentApi, isAbortError } from './api'
import { createShipments } from './seed'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')

function fixtures(count = 30): Shipment[] {
  return createShipments({ count, seed: 808, now: NOW })
}

function makeApi(overrides: Parameters<typeof createShipmentApi>[0] = {}) {
  return createShipmentApi({
    shipments: fixtures(),
    latencyMs: 0,
    now: () => NOW,
    ...overrides,
  })
}

describe('listShipments', () => {
  it('returns records matching the query', async () => {
    const api = makeApi()
    const result = await api.listShipments({ ...EMPTY_QUERY, statuses: ['in_transit'] })
    expect(result.length).toBeGreaterThan(0)
    expect(result.every((s) => s.status === 'in_transit')).toBe(true)
  })

  it('hands out copies rather than store references', async () => {
    const api = makeApi()
    const [first] = await api.listShipments(EMPTY_QUERY)
    expect(first).toBeDefined()
    if (!first) return

    first.customer = 'Mutated In Place'
    first.events.push({ id: 'x', kind: 'note', at: new Date(NOW).toISOString(), note: 'nope' })

    const refetched = await api.getShipment(first.id)
    expect(refetched.customer).not.toBe('Mutated In Place')
    expect(refetched.events.some((event) => event.id === 'x')).toBe(false)
  })

  it('rejects with an AbortError when the signal fires mid-flight', async () => {
    const api = makeApi({ latencyMs: 50 })
    const controller = new AbortController()
    const pending = api.listShipments(EMPTY_QUERY, { signal: controller.signal })
    controller.abort()

    await expect(pending).rejects.toSatisfy(isAbortError)
  })

  it('rejects immediately for an already-aborted signal', async () => {
    const api = makeApi({ latencyMs: 50 })
    const controller = new AbortController()
    controller.abort()

    await expect(
      api.listShipments(EMPTY_QUERY, { signal: controller.signal }),
    ).rejects.toSatisfy(isAbortError)
  })
})

describe('getShipment', () => {
  it('resolves a known id', async () => {
    const api = makeApi()
    const [first] = fixtures()
    expect(first).toBeDefined()
    if (!first) return
    await expect(api.getShipment(first.id)).resolves.toMatchObject({ id: first.id })
  })

  it('throws a 404 ApiError for an unknown id', async () => {
    const api = makeApi()
    await expect(api.getShipment('shp_nope')).rejects.toBeInstanceOf(ApiError)
    await expect(api.getShipment('shp_nope')).rejects.toMatchObject({ status: 404 })
  })
})

describe('updateShipments', () => {
  it('applies the patch and stamps updatedAt', async () => {
    const api = makeApi()
    const [first] = fixtures()
    if (!first) throw new Error('fixture set is empty')

    const [updated] = await api.updateShipments([first.id], { status: 'held' })
    expect(updated?.status).toBe('held')
    expect(updated?.updatedAt).toBe(new Date(NOW).toISOString())

    const refetched = await api.getShipment(first.id)
    expect(refetched.status).toBe('held')
  })

  it('appends a timeline event for a real status change', async () => {
    const api = makeApi()
    const [first] = fixtures()
    if (!first) throw new Error('fixture set is empty')

    const before = await api.getShipment(first.id)
    const target = before.status === 'held' ? 'in_transit' : 'held'
    const [updated] = await api.updateShipments([first.id], { status: target })

    expect(updated?.events.length).toBe(before.events.length + 1)
    expect(updated?.events.at(-1)?.at).toBe(new Date(NOW).toISOString())
  })

  it('does not append an event when the status is unchanged', async () => {
    const api = makeApi()
    const [first] = fixtures()
    if (!first) throw new Error('fixture set is empty')

    const before = await api.getShipment(first.id)
    const [updated] = await api.updateShipments([first.id], { status: before.status })
    expect(updated?.events.length).toBe(before.events.length)
  })

  it('updates every id in one call', async () => {
    const api = makeApi()
    const ids = fixtures().slice(0, 4).map((s) => s.id)
    const updated = await api.updateShipments(ids, { carrier: 'Atlas Freight' })
    expect(updated).toHaveLength(4)
    expect(updated.every((s) => s.carrier === 'Atlas Freight')).toBe(true)
  })

  it('rejects the whole batch when any id is unknown', async () => {
    const api = makeApi()
    const [first] = fixtures()
    if (!first) throw new Error('fixture set is empty')

    await expect(
      api.updateShipments([first.id, 'shp_missing'], { status: 'held' }),
    ).rejects.toBeInstanceOf(ApiError)

    const untouched = await api.getShipment(first.id)
    expect(untouched.status).toBe(first.status)
  })

  it('surfaces simulated service failures', async () => {
    const api = makeApi({ failureRate: 1, random: () => 0 })
    const [first] = fixtures()
    if (!first) throw new Error('fixture set is empty')
    await expect(api.updateShipments([first.id], { status: 'held' })).rejects.toMatchObject({
      status: 503,
    })
  })
})
