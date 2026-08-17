import type { Shipment, ShipmentPatch, ShipmentQuery } from '../domain/types'
import { EVENT_LABELS, STATUS_EVENT_KIND } from '../domain/labels'
import { applyQuery } from '../lib/query'
import { createShipments } from './seed'

/**
 * An in-memory stand-in for the dispatch service.
 *
 * It deliberately behaves like a network: every call is asynchronous, takes a
 * variable amount of time and honours an `AbortSignal`. That is what lets the
 * console exercise cancellation and out-of-order response handling without a
 * server.
 */

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function abortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError')
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }

    // `onAbort` is referenced from the timer callback, which cannot run before
    // the declaration below is reached.
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export interface RequestOptions {
  signal?: AbortSignal
}

export interface ShipmentApi {
  /** Returns the shipments matching `query`, already filtered and sorted. */
  listShipments(query: ShipmentQuery, options?: RequestOptions): Promise<Shipment[]>
  getShipment(id: string, options?: RequestOptions): Promise<Shipment>
  /** Applies `patch` to every id and resolves with the updated records. */
  updateShipments(
    ids: readonly string[],
    patch: ShipmentPatch,
    options?: RequestOptions,
  ): Promise<Shipment[]>
}

export interface ShipmentApiOptions {
  /** Seed records. Defaults to the generated fixture set. */
  shipments?: readonly Shipment[]
  /** Fixed delay, or a function called per request to produce one. */
  latencyMs?: number | (() => number)
  /** Probability in `[0, 1]` that a write fails. Defaults to 0. */
  failureRate?: number
  /** Injectable clock, so tests can pin `updatedAt`. */
  now?: () => number
  /** Injectable RNG for failure simulation. */
  random?: () => number
}

/**
 * Latency that varies enough for a slow early request to land after a fast
 * later one - the exact condition the console has to survive.
 */
function defaultLatency(): number {
  return 120 + Math.random() * 380
}

/**
 * Deep copy of the mutable parts of a shipment. Written out rather than using
 * `structuredClone` so the module behaves identically in every test
 * environment.
 */
function cloneShipment(shipment: Shipment): Shipment {
  return {
    ...shipment,
    origin: { ...shipment.origin },
    destination: { ...shipment.destination },
    events: shipment.events.map((event) => ({ ...event })),
  }
}

export function createShipmentApi(options: ShipmentApiOptions = {}): ShipmentApi {
  const {
    shipments = createShipments(),
    latencyMs = defaultLatency,
    failureRate = 0,
    now = () => Date.now(),
    random = Math.random,
  } = options

  // The store owns its own copies so callers cannot mutate server state by
  // holding on to a record they were handed.
  const store = new Map<string, Shipment>(
    shipments.map((shipment) => [shipment.id, cloneShipment(shipment)]),
  )

  const nextLatency = () => (typeof latencyMs === 'function' ? latencyMs() : latencyMs)

  return {
    async listShipments(query, requestOptions = {}) {
      await sleep(nextLatency(), requestOptions.signal)
      const all = Array.from(store.values())
      return applyQuery(all, query, now()).map(cloneShipment)
    },

    async getShipment(id, requestOptions = {}) {
      await sleep(nextLatency(), requestOptions.signal)
      const shipment = store.get(id)
      if (!shipment) {
        throw new ApiError(`Shipment ${id} was not found`, 404)
      }
      return cloneShipment(shipment)
    },

    async updateShipments(ids, patch, requestOptions = {}) {
      await sleep(nextLatency(), requestOptions.signal)

      if (failureRate > 0 && random() < failureRate) {
        throw new ApiError('The dispatch service rejected the update', 503)
      }

      const missing = ids.filter((id) => !store.has(id))
      if (missing.length > 0) {
        throw new ApiError(`Unknown shipment ids: ${missing.join(', ')}`, 404)
      }

      const timestamp = new Date(now()).toISOString()
      const updated: Shipment[] = []

      for (const id of ids) {
        const current = store.get(id)
        if (!current) continue

        const next: Shipment = { ...current, ...patch, updatedAt: timestamp }

        if (patch.status && patch.status !== current.status) {
          const kind = STATUS_EVENT_KIND[patch.status]
          next.events = [
            ...current.events,
            {
              id: `${current.reference}-evt-${current.events.length + 1}`,
              kind,
              at: timestamp,
              note: EVENT_LABELS[kind],
            },
          ]
        }

        store.set(id, next)
        updated.push(cloneShipment(next))
      }

      return updated
    },
  }
}
