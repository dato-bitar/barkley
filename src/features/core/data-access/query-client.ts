// What Barkley fetched last survives a restart: the start page shows it at once and refreshes behind it,
// instead of building itself block by block. Only Barkley's own answers are kept, never a search.
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { type Query, QueryClient } from '@tanstack/react-query'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'
import Constants from 'expo-constants'
import { createMMKV } from 'react-native-mmkv'

import { BARKLEY_STORAGE_ID } from '@/features/barkley/data-access/mmkv-store'

const DAY = 24 * 60 * 60_000
/**
 * Kept: what the start page, the wallet and a report open with. Not kept: typed searches, and the big
 * per token extras (chart, trades, holders), which would make the one stored string heavy to rewrite.
 */
const NOT_KEPT = new Set(['search', 'health', 'chart', 'trades', 'holders'])
/** Raise when a stored answer changes shape without a new app version. */
const CACHE_VERSION = 1

// Same id, same file as the rest of the app's memory; this key holds the whole cache as one JSON string.
const storage = createMMKV({ id: BARKLEY_STORAGE_ID })

export const queryClient = new QueryClient({
  // A kept answer must outlive the restart, so unused queries stay in memory as long as they stay on disk.
  defaultOptions: { queries: { gcTime: DAY } },
})

function kept(query: Query): boolean {
  const [scope, kind] = query.queryKey
  return scope === 'barkley' && typeof kind === 'string' && !NOT_KEPT.has(kind) && query.state.status === 'success'
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  // A new app version may read the answers differently: it starts with an empty cache.
  buster: `${Constants.expoConfig?.version ?? '0'}:${CACHE_VERSION}`,
  dehydrateOptions: { shouldDehydrateQuery: kept },
  maxAge: DAY,
  persister: createSyncStoragePersister({
    key: 'barkley:query-cache',
    storage: {
      getItem: (key) => storage.getString(key) ?? null,
      removeItem: (key) => void storage.remove(key),
      setItem: (key, value) => storage.set(key, value),
    },
  }),
}
