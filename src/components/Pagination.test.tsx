import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination, type PaginationProps } from './Pagination'

function renderPagination(overrides: Partial<PaginationProps> = {}) {
  const props: PaginationProps = {
    pageIndex: 1,
    pageCount: 4,
    pageSize: 25,
    from: 26,
    to: 50,
    total: 93,
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
    ...overrides,
  }
  return { props, ...render(<Pagination {...props} />) }
}

describe('Pagination', () => {
  it('is a labelled navigation landmark', () => {
    renderPagination()
    expect(screen.getByRole('navigation', { name: 'Table pages' })).toBeInTheDocument()
  })

  it('reports the visible range politely', () => {
    renderPagination()
    expect(screen.getByRole('status')).toHaveTextContent('Showing 26–50 of 93')
  })

  it('says so when there is nothing to show', () => {
    renderPagination({ total: 0, from: 0, to: 0, pageIndex: 0, pageCount: 1 })
    expect(screen.getByRole('status')).toHaveTextContent('No shipments to show')
  })

  it('shows the current position', () => {
    renderPagination()
    expect(screen.getByText('Page 2 of 4')).toBeInTheDocument()
  })

  it('steps forward and back', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    renderPagination({ onPageChange })

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPageChange).toHaveBeenLastCalledWith(2)

    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onPageChange).toHaveBeenLastCalledWith(0)
  })

  it('jumps to the first and last pages', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    renderPagination({ onPageChange })

    await user.click(screen.getByRole('button', { name: 'First page' }))
    expect(onPageChange).toHaveBeenLastCalledWith(0)

    await user.click(screen.getByRole('button', { name: 'Last page' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
  })

  it('disables backwards navigation on the first page', () => {
    renderPagination({ pageIndex: 0 })

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'First page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('disables forwards navigation on the last page', () => {
    renderPagination({ pageIndex: 3 })

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Last page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
  })

  it('changes the page size', async () => {
    const user = userEvent.setup()
    const onPageSizeChange = vi.fn()
    renderPagination({ onPageSizeChange })

    await user.selectOptions(screen.getByLabelText('Rows per page'), '50')

    expect(onPageSizeChange).toHaveBeenCalledWith(50)
  })
})
