/**
 * A `localStorage` wrapper that never throws.
 *
 * Storage is genuinely unavailable in a few real situations — private browsing
 * modes, disabled site data, a full quota — and none of them should take the
 * console down. Every operation degrades to a no-op instead.
 */

export interface SafeStorage {
  read<T>(key: string, fallback: T): T
  write(key: string, value: unknown): boolean
  remove(key: string): void
  readonly available: boolean
}

const PREFIX = 'meridian:'

function probe(storage: Storage): boolean {
  const testKey = `${PREFIX}__probe__`
  try {
    storage.setItem(testKey, '1')
    storage.removeItem(testKey)
    return true
  } catch {
    return false
  }
}

function resolveStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return probe(window.localStorage) ? window.localStorage : null
  } catch {
    return null
  }
}

export function createSafeStorage(storage: Storage | null = resolveStorage()): SafeStorage {
  return {
    available: storage !== null,

    read<T>(key: string, fallback: T): T {
      if (!storage) return fallback
      try {
        const raw = storage.getItem(PREFIX + key)
        if (raw === null) return fallback
        return JSON.parse(raw) as T
      } catch {
        // Corrupt or hand-edited value. Treat it as absent rather than crashing
        // on every render that reads it.
        return fallback
      }
    },

    write(key: string, value: unknown): boolean {
      if (!storage) return false
      try {
        storage.setItem(PREFIX + key, JSON.stringify(value))
        return true
      } catch {
        return false
      }
    },

    remove(key: string): void {
      if (!storage) return
      try {
        storage.removeItem(PREFIX + key)
      } catch {
        // Nothing useful to do here.
      }
    },
  }
}

/** Prefixed key as it appears in the browser's storage inspector. */
export function storageKey(key: string): string {
  return PREFIX + key
}

export const appStorage: SafeStorage = createSafeStorage()
