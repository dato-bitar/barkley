// The face the app already knows for a token: its logo and symbol, taken from the favorites, the recent
// checks or a report still sitting in the query cache. Nothing is fetched here — an alert must not cost a
// request — so a token nobody looked at yet simply shows the grey circle with its letter.
import { useQueryClient } from '@tanstack/react-query'

import type { BatchItem, RiskReport } from './barkley-api'
import { useRecentChecks, useWatchlist } from './local-store'

export interface TokenFace {
  imageUrl: string | null
  symbol: string | null
}

export function useTokenFaces(mints: readonly string[]): Map<string, TokenFace> {
  const client = useQueryClient()
  const watchlist = useWatchlist()
  const recent = useRecentChecks()

  // Rebuilt on every render on purpose: the query cache is not reactive, so a memo would freeze a logo
  // that has just arrived. All three sources are short lists.
  const wanted = new Set(mints)
  const faces = new Map<string, TokenFace>()
  const add = (mint: string, face: TokenFace) => {
    if (!wanted.has(mint) || faces.has(mint)) return
    if (face.imageUrl === null && face.symbol === null) return
    faces.set(mint, face)
  }

  for (const item of watchlist) add(item.mint, { imageUrl: item.imageUrl, symbol: item.symbol })
  for (const item of recent) add(item.mint, { imageUrl: item.imageUrl, symbol: item.symbol })
  for (const [, report] of client.getQueriesData<RiskReport>({ queryKey: ['barkley', 'report'] })) {
    if (report) add(report.address, { imageUrl: report.imageUrl, symbol: report.symbol })
  }
  for (const [, items] of client.getQueriesData<BatchItem[]>({ queryKey: ['barkley', 'batch'] })) {
    for (const item of items ?? []) {
      if (item.report) add(item.mint, { imageUrl: item.report.imageUrl, symbol: item.report.symbol })
    }
  }
  return faces
}
