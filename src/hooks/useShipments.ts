import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, isAbortError, type ShipmentApi } from '../data/api'
import type { Shipment, ShipmentPatch, ShipmentQuery } from '../domain/types'

export type LoadStatus = 'loading' | 'refreshing' | 'ready' | 'error'

export interface PatchResult {
  ok: boolean
  error: string | null
}

export interface UseShipmentsResult {
  shipments: Shipment[]
  status: LoadStatus
  error: string | null
  /** True while any list request is in flight, first load or refresh. */
  isBusy: boolean
  /** Re-runs the current query against the service. */
  refresh: () => void
  /**
   * Applies `patch` to `ids` optimistically. The affected rows are rolled back
   * to their previous values if the service rejects the write.
   */
  applyPatch: (ids: readonly string[], patch: ShipmentPatch) => Promise<PatchResult>
}

export interface UseShipmentsOptions {
  api: ShipmentApi
  /**
   * Must be referentially stable between renders that mean the same query —
   * a fresh object literal on every render would restart the request loop.
   */
  query: ShipmentQuery
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong while talking to the dispatch service.'
}

/**
 * Loads the shipments matching `query` and keeps them in sync with edits.
 *
 * Two things make this more than a `fetch` in an effect:
 *
 * 1. Every query change aborts the request it supersedes, and a response is
 *    only accepted if it belongs to the newest request. Without the sequence
 *    check a slow early response can land after a fast later one and repaint
 *    the table with results the operator has already filtered away.
 * 2. Writes are optimistic, so a bulk status change feels instant, and are
 *    reverted per row if the service rejects them.
 */
export function useShipments({ api, query }: UseShipmentsOptions): UseShipmentsResult {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  // The ref mirrors the rendered list so writes can read the current records
  // without adding them to any dependency array.
  const shipmentsRef = useRef<Shipment[]>([])
  const commit = useCallback((updater: (current: Shipment[]) => Shipment[]) => {
    const next = updater(shipmentsRef.current)
    shipmentsRef.current = next
    setShipments(next)
  }, [])

  // Monotonic id of the newest list request. Responses that do not match are
  // stale and get dropped.
  const requestIdRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    requestIdRef.current += 1
    const requestId = requestIdRef.current

    setStatus((previous) => (previous === 'ready' ? 'refreshing' : 'loading'))

    api
      .listShipments(query, { signal: controller.signal })
      .then((result) => {
        if (requestId !== requestIdRef.current) return
        commit(() => result)
        setError(null)
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || requestId !== requestIdRef.current) return
        setError(messageOf(cause))
        setStatus('error')
      })

    return () => controller.abort()
  }, [api, query, reloadToken, commit])

  const refresh = useCallback(() => {
    setReloadToken((token) => token + 1)
  }, [])

  const applyPatch = useCallback(
    async (ids: readonly string[], patch: ShipmentPatch): Promise<PatchResult> => {
      if (ids.length === 0) return { ok: true, error: null }

      const targets = new Set(ids)
      const rollback = new Map(
        shipmentsRef.current.filter((s) => targets.has(s.id)).map((s) => [s.id, s]),
      )

      commit((current) => current.map((s) => (targets.has(s.id) ? { ...s, ...patch } : s)))

      try {
        const updated = await api.updateShipments(ids, patch)
        const byId = new Map(updated.map((s) => [s.id, s]))
        commit((current) => current.map((s) => byId.get(s.id) ?? s))
        return { ok: true, error: null }
      } catch (cause) {
        if (isAbortError(cause)) {
          return { ok: false, error: null }
        }
        // Revert only the rows this write touched, so a concurrent refresh is
        // not undone along with it.
        commit((current) => current.map((s) => rollback.get(s.id) ?? s))
        return { ok: false, error: messageOf(cause) }
      }
    },
    [api, commit],
  )

  return {
    shipments,
    status,
    error,
    isBusy: status === 'loading' || status === 'refreshing',
    refresh,
    applyPatch,
  }
}
