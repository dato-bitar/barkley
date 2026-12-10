import type { Holder } from '@/features/barkley/data-access/barkley-api'

/**
 * The share of the supply the biggest wallets hold. Null when not one of them carries a
 * percentage: adding up missing data would read as a reassuring 0 %.
 */
export function topHoldersShare(holders: readonly Holder[], count = 10): number | null {
  const shares = holders
    .slice(0, count)
    .map((holder) => holder.percentage)
    .filter((share): share is number => share !== null && Number.isFinite(share))
  if (shares.length === 0) return null
  return shares.reduce((sum, share) => sum + share, 0)
}
