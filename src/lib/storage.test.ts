import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSafeStorage, storageKey } from './storage'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()

  get length(): number {
    return this.map.size
  }

  clear(): void {
    this.map.clear()
  }

  getItem(key: string): string | null {
    return this.map.get(key) ?? null
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null
  }

  removeItem(key: string): void {
    this.map.delete(key)
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
}

describe('createSafeStorage', () => {
  let backing: MemoryStorage

  beforeEach(() => {
    backing = new MemoryStorage()
  })

  it('round-trips a value under a prefixed key', () => {
    const storage = createSafeStorage(backing)
    expect(storage.write('view', { search: 'atlas' })).toBe(true)
    expect(storage.read('view', null)).toEqual({ search: 'atlas' })
    expect(backing.getItem(storageKey('view'))).toBe('{"search":"atlas"}')
  })

  it('returns the fallback for a missing key', () => {
    const storage = createSafeStorage(backing)
    expect(storage.read('missing', 'default')).toBe('default')
  })

  it('returns the fallback for a corrupt value instead of throwing', () => {
    backing.setItem(storageKey('view'), '{not json')
    const storage = createSafeStorage(backing)
    expect(storage.read('view', 'default')).toBe('default')
  })

  it('removes a key', () => {
    const storage = createSafeStorage(backing)
    storage.write('view', 1)
    storage.remove('view')
    expect(storage.read('view', 'gone')).toBe('gone')
  })

  it('degrades to a no-op when storage is unavailable', () => {
    const storage = createSafeStorage(null)
    expect(storage.available).toBe(false)
    expect(storage.write('view', 1)).toBe(false)
    expect(storage.read('view', 'fallback')).toBe('fallback')
    expect(() => storage.remove('view')).not.toThrow()
  })

  it('reports a failed write when the quota is exceeded', () => {
    vi.spyOn(backing, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    })
    const storage = createSafeStorage(backing)
    expect(storage.write('view', 1)).toBe(false)
  })
})
