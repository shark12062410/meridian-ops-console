import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ShipmentApi } from '../data/api'
import { STATUS_LABELS } from '../domain/labels'
import type {
  ServiceLevel,
  ShipmentQuery,
  ShipmentStatus,
  SortField,
  SortSpec,
} from '../domain/types'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useKeyboardShortcut } from '../hooks/useKeyboardShortcut'
import { useLocalStorageState } from '../hooks/useLocalStorageState'
import { useNow } from '../hooks/useNow'
import { useSelection } from '../hooks/useSelection'
import { useShipments } from '../hooks/useShipments'
import { useToasts } from '../hooks/useToasts'
import { pluralize } from '../lib/format'
import { DEFAULT_PAGE_SIZE, paginate } from '../lib/pagination'
import { DEFAULT_SORT, isQueryActive, toggleInList } from '../lib/query'
import { summarize } from '../lib/summary'
import { BulkActionBar } from './BulkActionBar'
import { EmptyState } from './EmptyState'
import { FilterBar } from './FilterBar'
import { Pagination } from './Pagination'
import { ShipmentDrawer } from './ShipmentDrawer'
import { ShipmentTable } from './ShipmentTable'
import { SummaryTiles } from './SummaryTiles'

export interface ShipmentConsoleProps {
  api: ShipmentApi
  /** Milliseconds of idle typing before the search runs. */
  searchDebounceMs?: number
  /** Tick interval for the relative-time clock. 0 freezes it. */
  clockIntervalMs?: number
}

export function ShipmentConsole({
  api,
  searchDebounceMs = 250,
  clockIntervalMs = 60_000,
}: ShipmentConsoleProps) {
  const now = useNow(clockIntervalMs)
  const { push } = useToasts()

  const [search, setSearch] = useState('')
  const [statuses, setStatuses] = useState<ShipmentStatus[]>([])
  const [serviceLevels, setServiceLevels] = useState<ServiceLevel[]>([])
  const [lateOnly, setLateOnly] = useState(false)
  const [sort, setSort] = useState<SortSpec>(DEFAULT_SORT)

  const [pageSize, setPageSize] = useLocalStorageState('page-size', DEFAULT_PAGE_SIZE)
  const [pageIndex, setPageIndex] = useState(0)

  const [activeShipmentId, setActiveShipmentId] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const debouncedSearch = useDebouncedValue(search, searchDebounceMs)

  // The query object is the identity `useShipments` keys its requests on, so it
  // has to change exactly when the request should be re-issued and not before.
  const query = useMemo<ShipmentQuery>(
    () => ({ search: debouncedSearch, statuses, serviceLevels, lateOnly, sort }),
    [debouncedSearch, statuses, serviceLevels, lateOnly, sort],
  )

  const { shipments, status, error, isBusy, refresh, applyPatch } = useShipments({ api, query })

  // A narrower query almost never has as many pages as the one before it.
  useEffect(() => {
    setPageIndex(0)
  }, [query])

  const summary = useMemo(() => summarize(shipments, now), [shipments, now])
  const page = useMemo(
    () => paginate(shipments, pageIndex, pageSize),
    [shipments, pageIndex, pageSize],
  )
  const visibleIds = useMemo(() => page.items.map((shipment) => shipment.id), [page.items])

  const selection = useSelection(visibleIds)
  const hiddenSelectedCount = selection.selectedCount - selection.visibleSelectedCount

  const activeShipment = useMemo(
    () => shipments.find((shipment) => shipment.id === activeShipmentId) ?? null,
    [shipments, activeShipmentId],
  )

  useKeyboardShortcut({ key: '/' }, (event) => {
    event.preventDefault()
    searchInputRef.current?.focus()
  })

  const handleSortChange = useCallback((field: SortField) => {
    setSort((current) =>
      current.field === field
        ? { field, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { field, direction: 'asc' },
    )
  }, [])

  const handleReset = useCallback(() => {
    setSearch('')
    setStatuses([])
    setServiceLevels([])
    setLateOnly(false)
  }, [])

  const applyStatus = useCallback(
    async (ids: readonly string[], next: ShipmentStatus) => {
      if (ids.length === 0) return

      setIsApplying(true)
      const result = await applyPatch(ids, { status: next })
      setIsApplying(false)

      if (result.ok) {
        push({
          tone: 'success',
          title: `${pluralize(ids.length, 'shipment')} moved to ${STATUS_LABELS[next]}`,
        })
      } else if (result.error) {
        push({
          tone: 'error',
          title: 'The status change was not saved',
          description: result.error,
          durationMs: 8000,
        })
      }
    },
    [applyPatch, push],
  )

  const handleBulkStatus = useCallback(
    (next: ShipmentStatus) => {
      void applyStatus([...selection.selectedIds], next)
    },
    [applyStatus, selection.selectedIds],
  )

  const handleDrawerStatus = useCallback(
    (id: string, next: ShipmentStatus) => {
      void applyStatus([id], next)
    },
    [applyStatus],
  )

  const hasActiveFilters = isQueryActive({ ...query, search })

  return (
    <div className="console">
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        statuses={statuses}
        onToggleStatus={(value) => setStatuses((current) => toggleInList(current, value))}
        serviceLevels={serviceLevels}
        onToggleServiceLevel={(value) =>
          setServiceLevels((current) => toggleInList(current, value))
        }
        lateOnly={lateOnly}
        onLateOnlyChange={setLateOnly}
        onReset={handleReset}
        hasActiveFilters={hasActiveFilters}
        searchInputRef={searchInputRef}
      />

      <SummaryTiles summary={summary} isBusy={isBusy} />

      <div className="console__toolbar">
        {/* The row count is not announced here: the pagination range below is
            already a polite live region reporting the same change. */}
        <p className="console__result-count">
          {status === 'loading'
            ? 'Loading shipments…'
            : `${pluralize(shipments.length, 'shipment')} match the current filters`}
        </p>
        <button type="button" className="button" onClick={refresh} disabled={isBusy}>
          {isBusy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <BulkActionBar
        selectedCount={selection.selectedCount}
        hiddenSelectedCount={hiddenSelectedCount}
        isApplying={isApplying}
        onApplyStatus={handleBulkStatus}
        onClearSelection={selection.clear}
      />

      {status === 'error' ? (
        <EmptyState
          tone="error"
          title="The dispatch service could not be reached"
          description={error ?? 'Try again in a moment.'}
          action={
            <button type="button" className="button button--primary" onClick={refresh}>
              Try again
            </button>
          }
        />
      ) : status === 'loading' ? (
        <p className="console__loading" role="status">
          Loading shipments…
        </p>
      ) : shipments.length === 0 ? (
        <EmptyState
          title="No shipments match these filters"
          description="Widen the search or clear a filter to see more of the board."
          action={
            <button
              type="button"
              className="button"
              onClick={handleReset}
              disabled={!hasActiveFilters}
            >
              Clear all filters
            </button>
          }
        />
      ) : (
        <>
          <ShipmentTable
            shipments={page.items}
            selection={selection}
            sort={sort}
            onSortChange={handleSortChange}
            onOpen={setActiveShipmentId}
            activeShipmentId={activeShipmentId}
            now={now}
            isBusy={isBusy}
          />

          <Pagination
            pageIndex={page.pageIndex}
            pageCount={page.pageCount}
            pageSize={page.pageSize}
            from={page.from}
            to={page.to}
            total={page.total}
            onPageChange={setPageIndex}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPageIndex(0)
            }}
          />
        </>
      )}

      <ShipmentDrawer
        shipment={activeShipment}
        onClose={() => setActiveShipmentId(null)}
        onStatusChange={handleDrawerStatus}
        isSaving={isApplying}
        now={now}
      />
    </div>
  )
}
