import { describe, expect, it } from 'vitest'
import { createRng, pickOne, randomInt, shuffle } from './random'

describe('createRng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    const left = Array.from({ length: 25 }, () => a())
    const right = Array.from({ length: 25 }, () => b())
    expect(left).toEqual(right)
  })

  it('produces different sequences for different seeds', () => {
    const a = createRng(1)
    const b = createRng(2)
    expect(a()).not.toEqual(b())
  })

  it('stays within [0, 1)', () => {
    const rng = createRng(7)
    for (let i = 0; i < 500; i += 1) {
      const value = rng()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('randomInt', () => {
  it('stays within the inclusive range', () => {
    const rng = createRng(9)
    for (let i = 0; i < 500; i += 1) {
      const value = randomInt(rng, 3, 6)
      expect(value).toBeGreaterThanOrEqual(3)
      expect(value).toBeLessThanOrEqual(6)
      expect(Number.isInteger(value)).toBe(true)
    }
  })

  it('rejects an inverted range', () => {
    const rng = createRng(9)
    expect(() => randomInt(rng, 10, 2)).toThrow(RangeError)
  })
})

describe('pickOne', () => {
  it('only returns members of the collection', () => {
    const rng = createRng(11)
    const items = ['a', 'b', 'c'] as const
    for (let i = 0; i < 100; i += 1) {
      expect(items).toContain(pickOne(rng, items))
    }
  })

  it('throws on an empty collection', () => {
    expect(() => pickOne(createRng(1), [])).toThrow(RangeError)
  })
})

describe('shuffle', () => {
  it('preserves every member without mutating the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8]
    const output = shuffle(createRng(3), input)
    expect(output).not.toBe(input)
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(output.slice().sort((a, b) => a - b)).toEqual(input)
  })
})
