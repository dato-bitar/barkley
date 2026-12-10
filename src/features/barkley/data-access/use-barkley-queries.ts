import { useQuery } from '@tanstack/react-query'

import { markCopycats } from '@/features/barkley/util/mark-copycats'

import { barkleyApi, BarkleyApiError, type ChartRange, type HoldersView, type RadarList } from './barkley-api'

const MINUTE = 60_000

function retryUnlessClientError(failureCount: number, error: Error): boolean {
  const status = error instanceof BarkleyApiError ? error.status : 0
  if (status >= 400 && status < 500) return false
  return failureCount < 2
}

export function useHealth() {
  return useQuery({
    queryFn: () => barkleyApi.health(),
    queryKey: ['barkley', 'health'],
    retry: retryUnlessClientError,
    staleTime: 30 * MINUTE,
  })
}

export function useTokenReport(mint: string | null) {
  return useQuery({
    enabled: !!mint,
    queryFn: () => barkleyApi.report(mint as string),
    queryKey: ['barkley', 'report', mint],
    retry: retryUnlessClientError,
    staleTime: 5 * MINUTE,
  })
}

/** Search hits with `possibleCopycat` derived from the whole result list. */
export function useTokenSearch(query: string) {
  const trimmed = query.trim()
  return useQuery({
    enabled: trimmed.length >= 2,
    queryFn: async () => markCopycats(await barkleyApi.search(trimmed)),
    queryKey: ['barkley', 'search', trimmed.toLowerCase()],
    retry: retryUnlessClientError,
    staleTime: 2 * MINUTE,
  })
}

export function useTokenChart(mint: string, pool: string | null, range: ChartRange = '48h') {
  return useQuery({
    enabled: !!pool,
    queryFn: () => barkleyApi.chart(mint, pool as string, range),
    queryKey: ['barkley', 'chart', mint, pool, range],
    retry: retryUnlessClientError,
    staleTime: 5 * MINUTE,
  })
}

export function useTrades(mint: string, pool: string | null) {
  return useQuery({
    enabled: !!pool,
    queryFn: () => barkleyApi.trades(mint, pool as string),
    queryKey: ['barkley', 'trades', mint, pool],
    retry: retryUnlessClientError,
    staleTime: 2 * MINUTE,
  })
}

/**
 * Top holders. Without the Analyst key — or without holder data for this token — the proxy answers 404.
 * That is "not available", not a failure: the query resolves with `null` so the UI can simply hide the section.
 */
export function useHolders(mint: string | null) {
  return useQuery({
    enabled: !!mint,
    queryFn: async (): Promise<HoldersView | null> => {
      try {
        return await barkleyApi.holders(mint as string)
      } catch (error: unknown) {
        if (error instanceof BarkleyApiError && error.status === 404) return null
        throw error
      }
    },
    queryKey: ['barkley', 'holders', mint],
    retry: retryUnlessClientError,
    staleTime: 2 * MINUTE,
  })
}

/** New or trending tokens with a finished verdict. The server caches for 2 min, a cold call takes up to ~8 s. */
export function useRadar(list: RadarList) {
  return useQuery({
    queryFn: () => barkleyApi.radar(list),
    queryKey: ['barkley', 'radar', list],
    retry: retryUnlessClientError,
    staleTime: 2 * MINUTE,
  })
}

// The proxy accepts at most 8 tokens per call on the free CoinGecko plan.
const BATCH_CHUNK = 8

async function fetchReportsInChunks(mints: string[]) {
  const chunks = Array.from({ length: Math.ceil(mints.length / BATCH_CHUNK) }, (_, i) =>
    mints.slice(i * BATCH_CHUNK, (i + 1) * BATCH_CHUNK),
  )
  const results = []
  for (const chunk of chunks) results.push(...(await barkleyApi.batch(chunk)))
  return results
}

export function useTokenReports(mints: string[]) {
  return useQuery({
    enabled: mints.length > 0,
    queryFn: () => fetchReportsInChunks(mints),
    queryKey: ['barkley', 'batch', [...mints].sort()],
    retry: retryUnlessClientError,
    staleTime: MINUTE,
  })
}
