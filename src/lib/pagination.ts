export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export const DEFAULT_PAGE_SIZE = 25

export interface Page<T> {
  items: T[]
  /** Zero-based. */
  pageIndex: number
  pageCount: number
  pageSize: number
  total: number
  /** One-based index of the first item on the page, or 0 when empty. */
  from: number
  /** One-based index of the last item on the page, or 0 when empty. */
  to: number
}

/** Always at least 1, so "page 1 of 1" is what an empty result reads as. */
export function pageCountFor(total: number, pageSize: number): number {
  if (pageSize <= 0) return 1
  return Math.max(1, Math.ceil(total / pageSize))
}

/**
 * Keeps a page index inside the range a result set can actually support.
 *
 * Filters routinely shrink the result set out from under the current page, and
 * an out-of-range index renders an empty table that looks like a bug.
 */
export function clampPageIndex(pageIndex: number, total: number, pageSize: number): number {
  if (!Number.isFinite(pageIndex)) return 0
  const lastIndex = pageCountFor(total, pageSize) - 1
  return Math.min(Math.max(Math.trunc(pageIndex), 0), lastIndex)
}

export function paginate<T>(items: readonly T[], pageIndex: number, pageSize: number): Page<T> {
  const total = items.length
  const safePageSize = pageSize > 0 ? Math.trunc(pageSize) : DEFAULT_PAGE_SIZE
  const safeIndex = clampPageIndex(pageIndex, total, safePageSize)
  const start = safeIndex * safePageSize
  const slice = items.slice(start, start + safePageSize)

  return {
    items: slice,
    pageIndex: safeIndex,
    pageCount: pageCountFor(total, safePageSize),
    pageSize: safePageSize,
    total,
    from: slice.length === 0 ? 0 : start + 1,
    to: slice.length === 0 ? 0 : start + slice.length,
  }
}
