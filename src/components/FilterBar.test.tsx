import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { ServiceLevel, ShipmentStatus } from '../domain/types'
import { toggleInList } from '../lib/query'
import { FilterBar } from './FilterBar'

function Harness({ onReset = vi.fn() }: { onReset?: () => void }) {
  const [search, setSearch] = useState('')
  const [statuses, setStatuses] = useState<ShipmentStatus[]>([])
  const [serviceLevels, setServiceLevels] = useState<ServiceLevel[]>([])
  const [lateOnly, setLateOnly] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  return (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      statuses={statuses}
      onToggleStatus={(status) => setStatuses((current) => toggleInList(current, status))}
      serviceLevels={serviceLevels}
      onToggleServiceLevel={(level) => setServiceLevels((current) => toggleInList(current, level))}
      lateOnly={lateOnly}
      onLateOnlyChange={setLateOnly}
      onReset={onReset}
      hasActiveFilters={
        search.length > 0 || statuses.length > 0 || serviceLevels.length > 0 || lateOnly
      }
      searchInputRef={searchInputRef}
    />
  )
}

describe('FilterBar', () => {
  it('labels the search input visibly', () => {
    render(<Harness />)
    expect(screen.getByLabelText('Search shipments')).toBeInTheDocument()
  })

  it('describes the search input with its hint', () => {
    render(<Harness />)
    expect(screen.getByLabelText('Search shipments')).toHaveAccessibleDescription(
      /Reference, customer, carrier or city/,
    )
  })

  it('types into the search box', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByLabelText('Search shipments'), 'atlas')

    expect(screen.getByLabelText('Search shipments')).toHaveValue('atlas')
  })

  it('clears the search and returns focus to the input', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByLabelText('Search shipments')

    await user.type(input, 'atlas')
    await user.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
  })

  it('exposes status filters as grouped checkboxes', () => {
    render(<Harness />)
    const group = screen.getByRole('group', { name: 'Status' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /In transit/ })).not.toBeChecked()
  })

  it('toggles a status filter on and off', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const held = screen.getByRole('checkbox', { name: /Held/ })

    await user.click(held)
    expect(held).toBeChecked()

    await user.click(held)
    expect(held).not.toBeChecked()
  })

  it('toggles a status filter from the keyboard', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const draft = screen.getByRole('checkbox', { name: /Draft/ })

    draft.focus()
    await user.keyboard(' ')

    expect(draft).toBeChecked()
  })

  it('toggles the late-only switch', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const toggle = screen.getByRole('checkbox', { name: 'Late only' })

    await user.click(toggle)

    expect(toggle).toBeChecked()
  })

  it('disables reset until a filter is active', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    render(<Harness onReset={onReset} />)
    const reset = screen.getByRole('button', { name: 'Reset filters' })

    expect(reset).toBeDisabled()

    await user.click(screen.getByRole('checkbox', { name: /Held/ }))
    expect(reset).toBeEnabled()

    await user.click(reset)
    expect(onReset).toHaveBeenCalledOnce()
  })

  it('only shows the clear button once there is something to clear', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Search shipments'), 'a')

    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument()
  })
})
