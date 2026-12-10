import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { BarkleyApiError, barkleyApi } from '@/features/barkley/data-access/barkley-api'
import { parseHoldings } from '@/features/barkley/data-access/holdings-parse'

export const MAX_HOLDINGS = 20

export interface Holding {
  mint: string
  /** Human-readable balance (already divided by decimals). */
  amount: number
}

async function fetchHoldings(owner: Address): Promise<Holding[]> {
  const holdings = parseHoldings(await barkleyApi.holdings(owner))
  if (!holdings) throw new BarkleyApiError('The server sent a wallet Barkley cannot read.', 0)
  return holdings
}

/**
 * Token balances (mainnet, because CoinGecko market data only exists there), fetched through the proxy:
 * the public Solana RPC throttles hard and refuses browsers (API-REQUESTS K).
 */
export function useWalletHoldings(owner: Address | null) {
  return useQuery({
    enabled: !!owner,
    queryFn: () => fetchHoldings(owner as Address),
    queryKey: ['barkley', 'holdings', owner],
    staleTime: 60_000,
  })
}
