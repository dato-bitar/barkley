import type { SearchHit } from '@/features/barkley/data-access/barkley-api'

export interface MarkedSearchHit extends SearchHit {
  /** Unlisted hit that carries the name or symbol of a listed hit in the same result — show as "possible copycat". */
  possibleCopycat: boolean
}

function key(value: string | null): string | null {
  const trimmed = (value ?? '').trim().toLowerCase()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Flags the hits a beginner could mistake for the real token: not listed on CoinGecko, but
 * sharing a name or symbol with a listed hit of the same search. Pure; keeps the input order.
 */
export function markCopycats(hits: readonly SearchHit[]): MarkedSearchHit[] {
  const listed = new Set<string>()
  for (const hit of hits) {
    if (!hit.listedOnCoinGecko) continue
    const name = key(hit.name)
    const symbol = key(hit.symbol)
    if (name) listed.add(name)
    if (symbol) listed.add(symbol)
  }
  return hits.map((hit) => {
    const name = key(hit.name)
    const symbol = key(hit.symbol)
    const copies = (!!name && listed.has(name)) || (!!symbol && listed.has(symbol))
    return { ...hit, possibleCopycat: !hit.listedOnCoinGecko && copies }
  })
}
