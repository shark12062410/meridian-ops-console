import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useSelection } from './useSelection'

const ROWS = ['a', 'b', 'c', 'd', 'e']

function renderSelection(initial: readonly string[] = ROWS) {
  return renderHook(({ ids }: { ids: readonly string[] }) => useSelection(ids), {
    initialProps: { ids: initial },
  })
}

describe('useSelection', () => {
  it('starts empty', () => {
    const { result } = renderSelection()
    expect(result.current.selectedCount).toBe(0)
    expect(result.current.allVisibleSelected).toBe(false)
    expect(result.current.someVisibleSelected).toBe(false)
  })

  it('toggles a row on and back off', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('b'))
    expect(result.current.isSelected('b')).toBe(true)
    expect(result.current.selectedCount).toBe(1)

    act(() => result.current.toggle('b'))
    expect(result.current.isSelected('b')).toBe(false)
    expect(result.current.selectedCount).toBe(0)
  })

  it('selects a forward range from the last touched row', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('b'))
    act(() => result.current.toggle('d', true))

    expect([...result.current.selectedIds].sort()).toEqual(['b', 'c', 'd'])
  })

  it('selects a backward range', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('d'))
    act(() => result.current.toggle('b', true))

    expect([...result.current.selectedIds].sort()).toEqual(['b', 'c', 'd'])
  })

  it('falls back to a plain toggle when there is no anchor', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('c', true))

    expect([...result.current.selectedIds]).toEqual(['c'])
  })

  it('selects and deselects every visible row', () => {
    const { result } = renderSelection()

    act(() => result.current.setAllVisible(true))
    expect(result.current.selectedCount).toBe(5)
    expect(result.current.allVisibleSelected).toBe(true)
    expect(result.current.someVisibleSelected).toBe(false)

    act(() => result.current.setAllVisible(false))
    expect(result.current.selectedCount).toBe(0)
  })

  it('reports a partial visible selection', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('a'))

    expect(result.current.allVisibleSelected).toBe(false)
    expect(result.current.someVisibleSelected).toBe(true)
  })

  it('keeps selected rows that a filter hides', () => {
    const { result, rerender } = renderSelection()

    act(() => {
      result.current.toggle('a')
      result.current.toggle('e')
    })
    expect(result.current.selectedCount).toBe(2)

    // A filter narrows the table down to rows b-d.
    rerender({ ids: ['b', 'c', 'd'] })
    expect(result.current.selectedCount).toBe(2)
    expect(result.current.visibleSelectedCount).toBe(0)

    // Widening it again brings the same rows back, still selected.
    rerender({ ids: ROWS })
    expect(result.current.isSelected('a')).toBe(true)
    expect(result.current.isSelected('e')).toBe(true)
  })

  it('only clears visible rows when deselecting all', () => {
    const { result, rerender } = renderSelection()

    act(() => result.current.setAllVisible(true))
    rerender({ ids: ['b', 'c'] })

    act(() => result.current.setAllVisible(false))

    expect([...result.current.selectedIds].sort()).toEqual(['a', 'd', 'e'])
  })

  it('reports all-visible-selected against the visible rows only', () => {
    const { result, rerender } = renderSelection()

    act(() => {
      result.current.toggle('b')
      result.current.toggle('c')
    })

    rerender({ ids: ['b', 'c'] })
    expect(result.current.allVisibleSelected).toBe(true)
  })

  it('is never all-selected when there are no visible rows', () => {
    const { result, rerender } = renderSelection()
    act(() => result.current.toggle('a'))
    rerender({ ids: [] })
    expect(result.current.allVisibleSelected).toBe(false)
  })

  it('clears everything, hidden rows included', () => {
    const { result, rerender } = renderSelection()

    act(() => result.current.setAllVisible(true))
    rerender({ ids: ['b'] })

    act(() => result.current.clear())
    expect(result.current.selectedCount).toBe(0)
  })

  it('drops ids that no longer exist', () => {
    const { result } = renderSelection()

    act(() => result.current.setAllVisible(true))
    act(() => result.current.retain(['a', 'c']))

    expect([...result.current.selectedIds].sort()).toEqual(['a', 'c'])
  })

  it('keeps the same set identity when retain removes nothing', () => {
    const { result } = renderSelection()
    act(() => result.current.toggle('a'))
    const before = result.current.selectedIds

    act(() => result.current.retain(ROWS))

    expect(result.current.selectedIds).toBe(before)
  })

  it('anchors ranges to the row most recently touched', () => {
    const { result } = renderSelection()

    act(() => result.current.toggle('a'))
    act(() => result.current.toggle('c'))
    act(() => result.current.toggle('e', true))

    expect([...result.current.selectedIds].sort()).toEqual(['a', 'c', 'd', 'e'])
  })
})
