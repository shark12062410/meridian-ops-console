import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ApiError, type RequestOptions, type ShipmentApi } from '../data/api'
import { createShipments } from '../data/seed'
import type { Shipment, ShipmentPatch, ShipmentQuery } from '../domain/types'
import { EMPTY_QUERY } from '../lib/query'
import { useShipments } from './useShipments'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')
const FIXTURES = createShipments({ count: 6, seed: 31, now: NOW })

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

interface ListCall {
  query: ShipmentQuery
  signal: AbortSignal | undefined
  deferred: Deferred<Shipment[]>
}

interface UpdateCall {
  ids: readonly string[]
  patch: ShipmentPatch
  deferred: Deferred<Shipment[]>
}

/** A hand-driven API so tests decide exactly when each response lands. */
class ControllableApi implements ShipmentApi {
  readonly listCalls: ListCall[] = []
  readonly updateCalls: UpdateCall[] = []

  listShipments(query: ShipmentQuery, options: RequestOptions = {}): Promise<Shipment[]> {
    const call: ListCall = { query, signal: options.signal, deferred: deferred<Shipment[]>() }
    this.listCalls.push(call)
    return call.deferred.promise
  }

  getShipment(id: string): Promise<Shipment> {
    const found = FIXTURES.find((s) => s.id === id)
    return found ? Promise.resolve(found) : Promise.reject(new ApiError('missing', 404))
  }

  updateShipments(ids: readonly string[], patch: ShipmentPatch): Promise<Shipment[]> {
    const call: UpdateCall = { ids, patch, deferred: deferred<Shipment[]>() }
    this.updateCalls.push(call)
    return call.deferred.promise
  }
}

function subset(count: number): Shipment[] {
  return FIXTURES.slice(0, count)
}

function renderShipments(api: ShipmentApi, query: ShipmentQuery = EMPTY_QUERY) {
  return renderHook(({ q }: { q: ShipmentQuery }) => useShipments({ api, query: q }), {
    initialProps: { q: query },
  })
}

describe('useShipments', () => {
  it('starts in a loading state and issues one request', () => {
    const api = new ControllableApi()
    const { result } = renderShipments(api)

    expect(result.current.status).toBe('loading')
    expect(result.current.isBusy).toBe(true)
    expect(api.listCalls).toHaveLength(1)
  })

  it('renders the loaded shipments', async () => {
    const api = new ControllableApi()
    const { result } = renderShipments(api)

    await act(async () => {
      api.listCalls[0]?.deferred.resolve(subset(3))
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.isBusy).toBe(false)
    expect(result.current.shipments).toHaveLength(3)
  })

  it('aborts the request a new query supersedes', async () => {
    const api = new ControllableApi()
    const { rerender } = renderShipments(api)

    rerender({ q: { ...EMPTY_QUERY, search: 'atlas' } })

    expect(api.listCalls).toHaveLength(2)
    expect(api.listCalls[0]?.signal?.aborted).toBe(true)
    expect(api.listCalls[1]?.signal?.aborted).toBe(false)
  })

  it('ignores a stale response that resolves after a newer one', async () => {
    const api = new ControllableApi()
    const { result, rerender } = renderShipments(api)

    rerender({ q: { ...EMPTY_QUERY, search: 'atlas' } })
    expect(api.listCalls).toHaveLength(2)

    // The newer request answers first...
    await act(async () => {
      api.listCalls[1]?.deferred.resolve(subset(2))
    })
    expect(result.current.shipments).toHaveLength(2)

    // ...and the superseded one straggles in afterwards.
    await act(async () => {
      api.listCalls[0]?.deferred.resolve(subset(5))
    })

    expect(result.current.shipments).toHaveLength(2)
    expect(result.current.status).toBe('ready')
  })

  it('ignores a stale rejection from a superseded request', async () => {
    const api = new ControllableApi()
    const { result, rerender } = renderShipments(api)

    rerender({ q: { ...EMPTY_QUERY, search: 'atlas' } })

    await act(async () => {
      api.listCalls[1]?.deferred.resolve(subset(2))
    })

    await act(async () => {
      api.listCalls[0]?.deferred.reject(new ApiError('gateway timeout', 504))
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.error).toBeNull()
    expect(result.current.shipments).toHaveLength(2)
  })

  it('surfaces an error from the current request', async () => {
    const api = new ControllableApi()
    const { result } = renderShipments(api)

    await act(async () => {
      api.listCalls[0]?.deferred.reject(new ApiError('gateway timeout', 504))
    })

    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe('gateway timeout')
  })

  it('reports a refresh as refreshing rather than a cold load', async () => {
    const api = new ControllableApi()
    const { result } = renderShipments(api)

    await act(async () => {
      api.listCalls[0]?.deferred.resolve(subset(3))
    })

    act(() => {
      result.current.refresh()
    })

    expect(result.current.status).toBe('refreshing')
    // The already-loaded rows stay on screen while the refresh is in flight.
    expect(result.current.shipments).toHaveLength(3)
    expect(api.listCalls).toHaveLength(2)
  })

  it('aborts the in-flight request on unmount', () => {
    const api = new ControllableApi()
    const { unmount } = renderShipments(api)

    unmount()

    expect(api.listCalls[0]?.signal?.aborted).toBe(true)
  })
})

describe('useShipments applyPatch', () => {
  async function loaded() {
    const api = new ControllableApi()
    const view = renderShipments(api)
    await act(async () => {
      api.listCalls[0]?.deferred.resolve(subset(4))
    })
    return { api, ...view }
  }

  it('applies the change optimistically before the service answers', async () => {
    const { api, result } = await loaded()
    const target = result.current.shipments[0]
    if (!target) throw new Error('no shipment loaded')

    act(() => {
      void result.current.applyPatch([target.id], { status: 'held' })
    })

    expect(result.current.shipments[0]?.status).toBe('held')
    expect(api.updateCalls).toHaveLength(1)
  })

  it('reconciles with the records the service returns', async () => {
    const { api, result } = await loaded()
    const target = result.current.shipments[0]
    if (!target) throw new Error('no shipment loaded')

    let pending!: Promise<{ ok: boolean; error: string | null }>
    act(() => {
      pending = result.current.applyPatch([target.id], { status: 'held' })
    })

    await act(async () => {
      api.updateCalls[0]?.deferred.resolve([
        { ...target, status: 'held', carrier: 'Reassigned Freight' },
      ])
      await pending
    })

    expect(result.current.shipments[0]?.carrier).toBe('Reassigned Freight')
    await expect(pending).resolves.toEqual({ ok: true, error: null })
  })

  it('rolls the touched rows back when the write fails', async () => {
    const { api, result } = await loaded()
    const target = result.current.shipments[0]
    const untouched = result.current.shipments[1]
    if (!target || !untouched) throw new Error('not enough shipments loaded')
    const originalStatus = target.status

    let pending!: Promise<{ ok: boolean; error: string | null }>
    act(() => {
      pending = result.current.applyPatch([target.id], { status: 'cancelled' })
    })
    expect(result.current.shipments[0]?.status).toBe('cancelled')

    await act(async () => {
      api.updateCalls[0]?.deferred.reject(new ApiError('dispatch service unavailable', 503))
      await pending
    })

    expect(result.current.shipments[0]?.status).toBe(originalStatus)
    expect(result.current.shipments[1]).toEqual(untouched)
    await expect(pending).resolves.toEqual({
      ok: false,
      error: 'dispatch service unavailable',
    })
  })

  it('patches every id in the batch', async () => {
    const { api, result } = await loaded()
    const ids = result.current.shipments.slice(0, 3).map((s) => s.id)

    act(() => {
      void result.current.applyPatch(ids, { carrier: 'Atlas Freight' })
    })

    await waitFor(() => {
      expect(result.current.shipments.slice(0, 3).every((s) => s.carrier === 'Atlas Freight')).toBe(
        true,
      )
    })
    expect(api.updateCalls[0]?.ids).toEqual(ids)
  })

  it('short-circuits an empty batch without calling the service', async () => {
    const { api, result } = await loaded()

    await expect(result.current.applyPatch([], { status: 'held' })).resolves.toEqual({
      ok: true,
      error: null,
    })
    expect(api.updateCalls).toHaveLength(0)
  })
})
