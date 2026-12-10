// One MMKV instance for everything the app remembers. `createMMKV` with the same id opens the same
// native storage, so this shares the file with the cluster store (key `wallet-ui:cluster:v2`) without
// touching it — every key here is prefixed `barkley:`.
import { useSyncExternalStore } from 'react'
import { createMMKV } from 'react-native-mmkv'

export const BARKLEY_STORAGE_ID = 'barkley'

const storage = createMMKV({ id: BARKLEY_STORAGE_ID })

/** Reads a JSON value. Missing or corrupt data reads as `undefined` so the caller can fall back. */
function readJson(key: string): unknown {
  let raw: string | undefined
  try {
    raw = storage.getString(key)
  } catch {
    return undefined
  }
  if (raw === undefined) return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

export interface StoredValue<T> {
  readonly key: string
  get(): T
  set(next: T): void
  /** Writes the result of `change(current)`; never mutates the current value. */
  update(change: (current: T) => T): void
  reset(): void
  subscribe(listener: () => void): () => void
}

/**
 * A single JSON key in MMKV with a validating parser. The parsed value is cached so
 * `get()` can serve `useSyncExternalStore` (stable reference between writes).
 */
export function createStoredValue<T>(key: string, parse: (raw: unknown) => T): StoredValue<T> {
  const listeners = new Set<() => void>()
  let cache: { value: T } | null = null

  function get(): T {
    if (!cache) cache = { value: parse(readJson(key)) }
    return cache.value
  }

  function set(next: T): void {
    cache = { value: next }
    try {
      storage.set(key, JSON.stringify(next))
    } catch {
      // A full or locked storage must not break the running app; the value stays in memory.
    }
    for (const listener of [...listeners]) listener()
  }

  return {
    get,
    key,
    reset: () => set(parse(undefined)),
    set,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    update: (change) => set(change(get())),
  }
}

/** Re-renders when the stored value changes (also when another part of the app writes it). */
export function useStoredValue<T>(store: StoredValue<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}
