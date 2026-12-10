// Pure decisions behind a barks check: which tokens to send, and which alerts the user wants to see.
import type { Bark, BarkKind } from '@/features/barkley/data-access/barkley-api'
import type { BarkPrefs } from '@/features/barkley/data-access/local-store'

/** Mints per check: the proxy accepts 8 with the demo key, 20 with the analyst key. */
export const MINT_LIMITS: Record<'demo' | 'pro', number> = { demo: 8, pro: 20 }

export interface MintSelection {
  /** Wallet holdings ∪ watchlist, deduplicated and capped. */
  mints: string[]
  /** The subset of `mints` that sits in the wallet. */
  holdings: string[]
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => typeof value === 'string' && value.length > 0))]
}

/**
 * Wallet holdings ∪ watchlist, capped at `limit`. Holdings come first: a token the user actually
 * owns matters more than one they only watch, so it keeps its slot when the list is too long.
 */
export function capMints(
  walletMints: readonly string[],
  watchlistMints: readonly string[],
  limit: number,
): MintSelection {
  const wallet = unique(walletMints)
  const inWallet = new Set(wallet)
  const watched = unique(watchlistMints).filter((mint) => !inWallet.has(mint))
  const mints = [...wallet, ...watched].slice(0, Math.max(0, limit))
  return { holdings: mints.filter((mint) => inWallet.has(mint)), mints }
}

const PREF_FOR_KIND: Record<BarkKind, keyof BarkPrefs> = {
  new_token: 'newTokens',
  rug_alert: 'rugAlerts',
  verdict_change: 'verdictChanges',
}

/** Drops the alert kinds the user switched off in settings. */
export function filterBarksByPrefs(barks: readonly Bark[], prefs: BarkPrefs): Bark[] {
  return barks.filter((bark) => prefs[PREF_FOR_KIND[bark.kind]] !== false)
}
