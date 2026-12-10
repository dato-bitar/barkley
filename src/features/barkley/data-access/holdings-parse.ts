// Reads the proxy's `/v1/holdings` answer. One unreadable entry never empties the whole wallet.
import type { Holding } from '@/features/barkley/data-access/use-wallet-holdings'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** The tokens with a positive amount, in the server's order (largest first); null when the answer has no list. */
export function parseHoldings(data: unknown): Holding[] | null {
  if (!isRecord(data) || !Array.isArray(data.items)) return null
  return data.items.flatMap((item: unknown) =>
    isRecord(item) &&
    typeof item.mint === 'string' &&
    item.mint.length > 0 &&
    typeof item.amount === 'number' &&
    Number.isFinite(item.amount) &&
    item.amount > 0
      ? [{ amount: item.amount, mint: item.mint }]
      : [],
  )
}
