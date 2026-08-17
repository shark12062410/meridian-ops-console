import { useId } from 'react'
import { PAGE_SIZE_OPTIONS } from '../lib/pagination'
import { formatCount } from '../lib/format'

export interface PaginationProps {
  pageIndex: number
  pageCount: number
  pageSize: number
  from: number
  to: number
  total: number
  onPageChange: (pageIndex: number) => void
  onPageSizeChange: (pageSize: number) => void
}

export function Pagination({
  pageIndex,
  pageCount,
  pageSize,
  from,
  to,
  total,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const pageSizeId = useId()
  const isFirst = pageIndex <= 0
  const isLast = pageIndex >= pageCount - 1

  return (
    <nav className="pagination" aria-label="Table pages">
      <div className="pagination__size">
        <label className="pagination__label" htmlFor={pageSizeId}>
          Rows per page
        </label>
        <select
          id={pageSizeId}
          className="select"
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
        >
          {PAGE_SIZE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      {/* Polite, so paging does not interrupt whatever is being read. */}
      <p className="pagination__range" role="status">
        {total === 0
          ? 'No shipments to show'
          : `Showing ${formatCount(from)}–${formatCount(to)} of ${formatCount(total)}`}
      </p>

      <div className="pagination__controls">
        <button
          type="button"
          className="button"
          onClick={() => onPageChange(0)}
          disabled={isFirst}
          aria-label="First page"
        >
          «
        </button>
        <button
          type="button"
          className="button"
          onClick={() => onPageChange(pageIndex - 1)}
          disabled={isFirst}
        >
          Previous
        </button>
        <span className="pagination__position">
          Page {formatCount(pageIndex + 1)} of {formatCount(pageCount)}
        </span>
        <button
          type="button"
          className="button"
          onClick={() => onPageChange(pageIndex + 1)}
          disabled={isLast}
        >
          Next
        </button>
        <button
          type="button"
          className="button"
          onClick={() => onPageChange(pageCount - 1)}
          disabled={isLast}
          aria-label="Last page"
        >
          »
        </button>
      </div>
    </nav>
  )
}
