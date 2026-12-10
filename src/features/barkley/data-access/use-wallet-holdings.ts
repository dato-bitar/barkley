import { type Address, address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

const TOKEN_PROGRAM = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
const TOKEN_2022_PROGRAM = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')

export const MAX_HOLDINGS = 20

export interface Holding {
  mint: string
  /** Human-readable balance (already divided by decimals). */
  amount: number
}

interface ParsedTokenAccount {
  account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } }
}

async function fetchHoldings(owner: Address): Promise<Holding[]> {
  const responses = await Promise.all(
    [TOKEN_PROGRAM, TOKEN_2022_PROGRAM].map((programId) =>
      mainnetRpc.getTokenAccountsByOwner(owner, { programId }, { encoding: 'jsonParsed' }).send(),
    ),
  )
  const totals = new Map<string, number>()
  for (const { value } of responses) {
    for (const entry of value as unknown as ParsedTokenAccount[]) {
      const { mint, tokenAmount } = entry.account.data.parsed.info
      const amount = tokenAmount.uiAmount ?? 0
      if (amount > 0) totals.set(mint, (totals.get(mint) ?? 0) + amount)
    }
  }
  return [...totals.entries()].map(([mint, amount]) => ({ amount, mint }))
}

/** Token balances always come from mainnet, because CoinGecko market data only exists for mainnet tokens. */
export function useWalletHoldings(owner: Address | null) {
  return useQuery({
    enabled: !!owner,
    queryFn: () => fetchHoldings(owner as Address),
    queryKey: ['barkley', 'holdings', owner],
    staleTime: 60_000,
  })
}
