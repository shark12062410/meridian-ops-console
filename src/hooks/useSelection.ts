import { useCallback, useMemo, useRef, useState } from 'react'

export interface SelectionApi {
  selectedIds: ReadonlySet<string>
  selectedCount: number
  isSelected: (id: string) => boolean
  /** How many of the currently visible rows are selected. */
  visibleSelectedCount: number
  allVisibleSelected: boolean
  someVisibleSelected: boolean
  /** Toggles one row. With `extend`, selects the range from the last row touched. */
  toggle: (id: string, extend?: boolean) => void
  /** Selects or deselects every visible row, leaving hidden rows alone. */
  setAllVisible: (selected: boolean) => void
  clear: () => void
  /** Drops ids that no longer exist, e.g. after a record is removed upstream. */
  retain: (validIds: Iterable<string>) => void
}

/**
 * Row selection for the shipment table.
 *
 * Selection is keyed by shipment id and deliberately survives filtering: an
 * operator who selects three rows, narrows the list to check something, then
 * widens it again still has those three rows selected. Only `retain` ever
 * removes an id the user did not deselect.
 *
 * @param orderedIds ids of the visible rows, in display order. Pass a memoized
 * array — it is a dependency of every returned callback.
 */
export function useSelection(orderedIds: readonly string[]): SelectionApi {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set<string>())

  // Anchor for shift-click ranges: the last row the operator touched directly.
  const anchorRef = useRef<string | null>(null)

  const toggle = useCallback(
    (id: string, extend = false) => {
      // Read the anchor before moving it: the state updater runs during the
      // next render, by which point the ref already points at this row.
      const anchor = anchorRef.current
      anchorRef.current = id

      setSelectedIds((previous) => {
        const next = new Set(previous)

        if (extend && anchor !== null && anchor !== id) {
          const from = orderedIds.indexOf(anchor)
          const to = orderedIds.indexOf(id)

          if (from !== -1 && to !== -1) {
            const start = Math.min(from, to)
            const end = Math.max(from, to)
            for (let i = start; i <= end; i += 1) {
              const rowId = orderedIds[i]
              if (rowId !== undefined) next.add(rowId)
            }
            return next
          }
        }

        if (next.has(id)) {
          next.delete(id)
        } else {
          next.add(id)
        }
        return next
      })
    },
    [orderedIds],
  )

  const setAllVisible = useCallback(
    (selected: boolean) => {
      setSelectedIds((previous) => {
        const next = new Set(previous)
        for (const id of orderedIds) {
          if (selected) {
            next.add(id)
          } else {
            next.delete(id)
          }
        }
        return next
      })
      anchorRef.current = null
    },
    [orderedIds],
  )

  const clear = useCallback(() => {
    setSelectedIds((previous) => (previous.size === 0 ? previous : new Set<string>()))
    anchorRef.current = null
  }, [])

  const retain = useCallback((validIds: Iterable<string>) => {
    const valid = new Set(validIds)
    setSelectedIds((previous) => {
      const next = new Set([...previous].filter((id) => valid.has(id)))
      return next.size === previous.size ? previous : next
    })
  }, [])

  // Derived during render rather than mirrored into state, so these can never
  // disagree with `selectedIds`.
  const visibleSelectedCount = useMemo(
    () => orderedIds.reduce((count, id) => (selectedIds.has(id) ? count + 1 : count), 0),
    [orderedIds, selectedIds],
  )

  const isSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds])

  return useMemo<SelectionApi>(
    () => ({
      selectedIds,
      selectedCount: selectedIds.size,
      isSelected,
      visibleSelectedCount,
      allVisibleSelected: orderedIds.length > 0 && visibleSelectedCount === orderedIds.length,
      someVisibleSelected: visibleSelectedCount > 0 && visibleSelectedCount < orderedIds.length,
      toggle,
      setAllVisible,
      clear,
      retain,
    }),
    [
      selectedIds,
      isSelected,
      visibleSelectedCount,
      orderedIds.length,
      toggle,
      setAllVisible,
      clear,
      retain,
    ],
  )
}
