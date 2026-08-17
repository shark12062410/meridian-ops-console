import { describe, expect, it } from 'vitest'
import { clampPageIndex, pageCountFor, paginate } from './pagination'

const ITEMS = Array.from({ length: 47 }, (_, i) => i + 1)

describe('pageCountFor', () => {
  it('rounds up partial pages', () => {
    expect(pageCountFor(47, 25)).toBe(2)
    expect(pageCountFor(50, 25)).toBe(2)
    expect(pageCountFor(51, 25)).toBe(3)
  })

  it('never reports fewer than one page', () => {
    expect(pageCountFor(0, 25)).toBe(1)
  })
})

describe('clampPageIndex', () => {
  it('leaves a valid index alone', () => {
    expect(clampPageIndex(1, 47, 25)).toBe(1)
  })

  it('pulls an index past the end back to the last page', () => {
    expect(clampPageIndex(9, 47, 25)).toBe(1)
  })

  it('collapses to the first page when the result set empties out', () => {
    expect(clampPageIndex(4, 0, 25)).toBe(0)
  })

  it('rejects negative and non-finite indices', () => {
    expect(clampPageIndex(-3, 47, 25)).toBe(0)
    expect(clampPageIndex(Number.NaN, 47, 25)).toBe(0)
  })
})

describe('paginate', () => {
  it('slices the requested page', () => {
    const page = paginate(ITEMS, 1, 25)
    expect(page.items).toHaveLength(22)
    expect(page.items[0]).toBe(26)
    expect(page.pageIndex).toBe(1)
    expect(page.pageCount).toBe(2)
  })

  it('reports a one-based human range', () => {
    expect(paginate(ITEMS, 0, 25)).toMatchObject({ from: 1, to: 25, total: 47 })
    expect(paginate(ITEMS, 1, 25)).toMatchObject({ from: 26, to: 47 })
  })

  it('reports a zero range for an empty result set', () => {
    expect(paginate([], 0, 25)).toMatchObject({ from: 0, to: 0, total: 0, pageCount: 1 })
  })

  it('clamps an out-of-range index instead of returning nothing', () => {
    const page = paginate(ITEMS, 12, 25)
    expect(page.pageIndex).toBe(1)
    expect(page.items).toHaveLength(22)
  })

  it('falls back to a sane page size for non-positive input', () => {
    expect(paginate(ITEMS, 0, 0).pageSize).toBe(25)
  })

  it('does not mutate the input', () => {
    const snapshot = ITEMS.slice()
    paginate(ITEMS, 1, 10)
    expect(ITEMS).toEqual(snapshot)
  })
})
