/**
 * Tiny deterministic PRNG helpers.
 *
 * The console ships with generated demo data. Using a seeded generator keeps
 * that data stable between reloads and, more importantly, makes tests that
 * assert on specific records reproducible.
 */

export type Rng = () => number

/**
 * mulberry32 — a compact 32-bit generator with good enough distribution for
 * fixture data. Returns a function producing floats in `[0, 1)`.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Inclusive on both ends. */
export function randomInt(rng: Rng, min: number, max: number): number {
  if (max < min) {
    throw new RangeError(`randomInt: max (${max}) is below min (${min})`)
  }
  return min + Math.floor(rng() * (max - min + 1))
}

export function pickOne<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) {
    throw new RangeError('pickOne: cannot pick from an empty collection')
  }
  return item
}

/** Fisher-Yates, on a copy. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const a = result[i]
    const b = result[j]
    if (a === undefined || b === undefined) continue
    result[i] = b
    result[j] = a
  }
  return result
}
