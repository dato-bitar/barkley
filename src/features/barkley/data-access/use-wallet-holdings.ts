import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { BarkleyApiError, barkleyApi } from '@/features/barkley/data-access/barkley-api'
import type { HoldingsView } from '@/features/barkley/data-access/holdings'
import { parseHoldings } from '@/features/barkley/data-access/holdings-parse'

export const MAX_HOLDINGS = 20

// The shapes live in `holdings.ts`; re-exported here because every screen already imports from this hook.
export type {
  EmptyAccount,
  Holding,
  HoldingsView,
  SolBalance,
  TokenApproval,
} from '@/features/barkley/data-access/holdings'

async function fetchHoldings(owner: Address): Promise<HoldingsView> {
  const holdings = parseHoldings(await barkleyApi.holdings(owner))
  if (!holdings) throw new BarkleyApiError('The server sent a wallet Barkley cannot read.', 0)
  return holdings
}

/**
 * Token balances, the SOL balance, open approvals and the empty accounts (mainnet, because CoinGecko
 * market data only exists there), through the proxy: the public Solana RPC refuses this query outright
 * (API.md, request K2). The server caches a wallet for 20 s, and after a revoke the page must see the
 * change, so nothing older than that is reused.
 */
export function useWalletHoldings(owner: Address | null) {
  return useQuery({
    enabled: !!owner,
    queryFn: () => fetchHoldings(owner as Address),
    queryKey: ['barkley', 'holdings', owner],
    staleTime: 20_000,
  })
}
