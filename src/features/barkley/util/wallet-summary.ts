// What a wallet full of tokens adds up to: the worst verdict, the counts, the money, the words.
// Pure text and arithmetic, so the Wallet screen only arranges what these answer.
import type { BatchItem, RiskLevel, RiskReport } from '@/features/barkley/data-access/barkley-api'
import type { Holding } from '@/features/barkley/data-access/use-wallet-holdings'

/** A verdict a wallet can carry, including "we have no report for this token". */
export type WalletVerdict = RiskLevel | 'unknown'

export interface VerdictCounts {
  high: number
  medium: number
  low: number
  /** Tokens the proxy has no report for: no CoinGecko data, often spam airdrops. */
  unknown: number
}

/** Loudest first: one High risk token decides the whole wallet. */
export const VERDICT_ORDER: readonly WalletVerdict[] = ['high', 'medium', 'low', 'unknown']

export function verdictCounts(items: readonly BatchItem[]): VerdictCounts {
  const counts: VerdictCounts = { high: 0, low: 0, medium: 0, unknown: 0 }
  for (const item of items) {
    if (item.report) counts[item.report.risk] += 1
    else counts.unknown += 1
  }
  return counts
}

/**
 * The verdict the wallet wears: High beats Medium beats Low. A wallet with no report at all
 * is "unknown" — never "low", which would claim it is safe.
 */
export function worstVerdict(items: readonly BatchItem[]): WalletVerdict {
  const counts = verdictCounts(items)
  if (counts.high > 0) return 'high'
  if (counts.medium > 0) return 'medium'
  if (counts.low > 0) return 'low'
  return 'unknown'
}

export function verdictCount(counts: VerdictCounts, verdict: WalletVerdict): number {
  return counts[verdict]
}

/** Tokens the wallet holds, with a report or without. */
export function tokenCount(counts: VerdictCounts): number {
  return counts.high + counts.medium + counts.low + counts.unknown
}

/** Reports that came back, so the screen never claims to have checked a token it could not. */
export function checkedCount(items: readonly BatchItem[]): number {
  return items.filter((item) => !!item.report).length
}

/**
 * What the checked tokens are worth: balance × price. Returns null when no price is known at all,
 * so the screen shows "–" instead of a reassuring "$0.00".
 */
export function heldValueUsd(holdings: readonly Holding[], items: readonly BatchItem[]): number | null {
  const price = new Map<string, number>()
  for (const item of items) {
    const value = item.report?.market.priceUsd
    if (typeof value === 'number' && Number.isFinite(value)) price.set(item.mint, value)
  }
  let total = 0
  let known = false
  for (const holding of holdings) {
    const usd = price.get(holding.mint)
    if (usd === undefined || !Number.isFinite(holding.amount)) continue
    total += holding.amount * usd
    known = true
  }
  return known ? total : null
}

/** What one token in the wallet is worth, or null when its price is unknown. */
export function tokenValueUsd(amount: number | undefined, report: RiskReport | null): number | null {
  const price = report?.market.priceUsd
  if (amount === undefined || !Number.isFinite(amount)) return null
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return amount * price
}

/** Worst first, so the tokens that matter sit at the top of every list. */
export function sortByVerdict(items: readonly BatchItem[]): BatchItem[] {
  const rank = (item: BatchItem) => VERDICT_ORDER.indexOf(item.report?.risk ?? 'unknown')
  return [...items].sort((a, b) => rank(a) - rank(b) || a.mint.localeCompare(b.mint))
}

export function itemsAtVerdict(items: readonly BatchItem[], verdict: WalletVerdict): BatchItem[] {
  return sortByVerdict(items).filter((item) => (item.report?.risk ?? 'unknown') === verdict)
}

/** The one signal worth putting under a token's name: a red flag first, then a warning. */
export function topSignalLabel(report: RiskReport): string | null {
  const signals = report.signals ?? []
  const pick =
    signals.find((signal) => signal.status === 'bad' && signal.critical) ??
    signals.find((signal) => signal.status === 'bad') ??
    signals.find((signal) => signal.status === 'warn')
  return pick?.label ?? null
}

/** The line under a token's name: its worst signal, or why there is nothing to say. */
export function rowSubtitle(item: BatchItem): string {
  if (!item.report) return 'No data'
  return topSignalLabel(item.report) ?? 'No red flags'
}

/** Barkley's own words about the whole wallet. Null for "unknown": the theme keeps that line. */
export function walletVoice(verdict: WalletVerdict, counts: VerdictCounts): string | null {
  if (verdict === 'high') return `Grrr. ${counts.high} of them smell bad.`
  if (verdict === 'medium') return 'Hmm. Some of them smell a bit funny.'
  if (verdict === 'low') return 'Woof. Nothing smells off.'
  return null
}

/** The caption under the big "N of M": what those N tokens are. */
export function verdictCaption(verdict: WalletVerdict): string {
  if (verdict === 'high') return 'tokens are High risk'
  if (verdict === 'medium') return 'tokens are Medium risk'
  if (verdict === 'low') return 'No red flags'
  return 'tokens have no data'
}

/** "3 of 14" — the worst verdict's share of the wallet. */
export function verdictHeadline(verdict: WalletVerdict, counts: VerdictCounts): string {
  return `${verdictCount(counts, verdict)} of ${tokenCount(counts)}`
}
