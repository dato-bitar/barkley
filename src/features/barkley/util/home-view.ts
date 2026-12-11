// Words and choices for the start page: the wallet sentence, which warnings show, and the left column.
import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import type { InboxBark, RecentCheck, WatchedToken } from '@/features/barkley/data-access/local-store'
import { timeAgo } from '@/features/barkley/util/format'
import { splitWallet, type WalletToken } from '@/features/barkley/util/wallet-view'

/** A rough overview on the start page; the wallet page has the details. */
export const MAX_ALERTS = 3
/** Rows per column in the 50/50 split under the wallet. */
export const COLUMN_ROWS = 3

/** Only changes for the worse are warnings; a new token on the radar is not about your wallet. */
const WARNING_KINDS = new Set(['verdict_change', 'rug_alert'])

export interface WalletHeadline {
  /** The big number in front of the sentence, or null when the sentence stands alone. */
  big: string | null
  text: string
}

export function walletHeadline({
  high,
  junk = 0,
  low,
  medium,
  total,
  unknown,
}: {
  high: number
  /** Airdrop junk is not in `total`; it only speaks when nothing else is there. */
  junk?: number
  low: number
  medium: number
  total: number
  unknown: number
}): WalletHeadline {
  if (total === 0) {
    return { big: null, text: junk > 0 ? 'No real tokens, only airdrop junk' : 'Your wallet holds no tokens' }
  }
  const tokens = `${total} ${total === 1 ? 'token' : 'tokens'}`
  if (high > 0) return { big: String(high), text: `of your ${tokens} ${high === 1 ? 'is' : 'are'} High risk` }
  if (medium > 0) return { big: null, text: `None of your ${tokens} is High risk` }
  // A token without data is never "fine": Barkley simply does not know it (wallet-summary: never claim safe).
  if (low === 0) return { big: null, text: `Barkley has no data on your ${total === 1 ? 'token' : tokens} yet` }
  if (unknown > 0) return { big: null, text: `${low} of your ${tokens} look fine, ${unknown} have no data` }
  if (total === 1) return { big: null, text: 'Your one token looks fine' }
  return { big: null, text: `All ${total} of your tokens look fine` }
}

export interface HomeWallet {
  counts: { high: number; low: number; medium: number; unknown: number }
  headline: WalletHeadline
  /** How many tokens were left out as airdrop junk. */
  junk: number
  /** The tokens worth a warning: everything you hold except the junk. */
  watched: string[]
}

/**
 * The start page judges the wallet the way the wallet page does: airdrop junk (no money in it, High risk
 * or unknown to CoinGecko) is left out, so a spam token for a cent cannot make the wallet look dangerous.
 * A token whose check failed this time stays in, as "no data".
 */
export function homeWallet(tokens: readonly WalletToken[]): HomeWallet {
  const { junk, real, unchecked } = splitWallet(tokens)
  const counts = { high: 0, low: 0, medium: 0, unknown: unchecked.length }
  for (const token of real) counts[token.verdict] += 1
  const total = real.length + unchecked.length
  return {
    counts,
    headline: walletHeadline({ ...counts, junk: junk.length, total }),
    junk: junk.length,
    watched: [...real, ...unchecked].map((token) => token.mint),
  }
}

/** Unread warnings about tokens you hold, one per token (the newest), newest first, at most three. */
export function walletAlerts(inbox: readonly InboxBark[], heldMints: readonly string[]): InboxBark[] {
  const held = new Set(heldMints)
  const newest = new Map<string, InboxBark>()
  for (const item of inbox) {
    if (item.read || !WARNING_KINDS.has(item.kind) || !held.has(item.mint)) continue
    const seen = newest.get(item.mint)
    if (!seen || Date.parse(item.createdAt) > Date.parse(seen.createdAt)) newest.set(item.mint, item)
  }
  return [...newest.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, MAX_ALERTS)
}

/** "The creator minted 2B more tokens, 3 h ago": what happened, in one sentence, and when. */
export function alertSubtitle(item: Pick<InboxBark, 'body' | 'title' | 'createdAt'>, now?: number): string {
  const sentence =
    item.body
      .trim()
      .split(/(?<=[.!?])\s+/)[0]
      ?.replace(/[.!]$/, '') ?? ''
  return `${sentence.length > 0 ? sentence : item.title.trim()}, ${timeAgo(item.createdAt, now)}`
}

export interface ColumnItem {
  mint: string
  symbol: string | null
  name: string | null
  imageUrl: string | null
  risk: RiskLevel
}

export interface LeftColumn {
  title: 'Favorites' | 'Recently checked'
  items: ColumnItem[]
}

/** Favorites when there are any, else what you checked last, else nothing (the right column takes the width). */
export function leftColumn(favorites: readonly WatchedToken[], recent: readonly RecentCheck[]): LeftColumn | null {
  if (favorites.length > 0) {
    return {
      items: favorites.slice(0, COLUMN_ROWS).map((item) => ({
        imageUrl: item.imageUrl,
        mint: item.mint,
        name: item.name,
        risk: item.lastRisk,
        symbol: item.symbol,
      })),
      title: 'Favorites',
    }
  }
  if (recent.length > 0) {
    return {
      items: recent.slice(0, COLUMN_ROWS).map((item) => ({
        imageUrl: item.imageUrl,
        mint: item.mint,
        name: item.name,
        risk: item.risk,
        symbol: item.symbol,
      })),
      title: 'Recently checked',
    }
  }
  return null
}
