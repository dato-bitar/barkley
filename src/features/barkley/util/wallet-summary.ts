// How a wallet full of tokens splits by verdict. The start page's wallet block asks this; the Wallet page's
// own arithmetic (the money, the junk, the card) lives in wallet-view.ts.
import type { BatchItem, RiskLevel } from '@/features/barkley/data-access/barkley-api'

/** A verdict a wallet can carry, including "we have no report for this token". */
export type WalletVerdict = RiskLevel | 'unknown'

export interface VerdictCounts {
  high: number
  medium: number
  low: number
  /** Tokens the proxy has no report for: no CoinGecko data, often spam airdrops. */
  unknown: number
}

export function verdictCounts(items: readonly BatchItem[]): VerdictCounts {
  const counts: VerdictCounts = { high: 0, low: 0, medium: 0, unknown: 0 }
  for (const item of items) {
    if (item.report) counts[item.report.risk] += 1
    else counts.unknown += 1
  }
  return counts
}
