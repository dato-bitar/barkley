// What the Wallet page shows: which tokens hold money, which are airdrop junk, and the one card's words.
// Pure arithmetic and text, so the screen only arranges what these answer.
import type { BatchItem, RiskLevel } from '@/features/barkley/data-access/barkley-api'
import type { Holding, TokenApproval } from '@/features/barkley/data-access/holdings'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { firstSentence } from '@/features/barkley/util/radar-text'
import type { WalletVerdict } from '@/features/barkley/util/wallet-summary'
import { VERDICT } from '@/features/ui/theme'

/**
 * Rent a plain SPL token account holds (165 bytes). Closing one pays it back, which is the reason
 * to clean up at all. Token-2022 accounts with extensions hold a little more; this stays the estimate.
 */
export const RENT_PER_TOKEN_ACCOUNT_SOL = 0.00203928

/** Below this much money a token is not worth a verdict on the card; it is a chore for Clean up. */
const JUNK_UNDER_USD = 1

export interface WalletToken {
  mint: string
  /** Human-readable balance, already divided by decimals. */
  amount: number
  /** Everything the batch knows about it; `report` is null when CoinGecko has no data. */
  item: BatchItem
  /** balance × price, null when no price is known. Never guessed. */
  valueUsd: number | null
  verdict: WalletVerdict
}

export interface SolBalance {
  amount: number
  /** Null until the server prices SOL (API request K2); then SOL counts in the total. */
  priceUsd: number | null
}

/** What one token in the wallet is worth, or null when the balance or the price is missing. */
export function tokenUsdValue(amount: number | undefined, priceUsd: number | null | undefined): number | null {
  if (amount === undefined || !Number.isFinite(amount)) return null
  if (typeof priceUsd !== 'number' || !Number.isFinite(priceUsd)) return null
  return amount * priceUsd
}

/** Every holding with its report and its money, most money first; tokens without a price last. */
export function walletTokens(holdings: readonly Holding[], items: readonly BatchItem[]): WalletToken[] {
  const byMint = new Map(items.map((item) => [item.mint, item]))
  return holdings
    .map((holding): WalletToken => {
      const item = byMint.get(holding.mint) ?? { error: null, mint: holding.mint, report: null }
      return {
        amount: holding.amount,
        item,
        mint: holding.mint,
        valueUsd: tokenUsdValue(holding.amount, item.report?.market.priceUsd),
        verdict: item.report?.risk ?? 'unknown',
      }
    })
    .sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1) || a.mint.localeCompare(b.mint))
}

/**
 * CoinGecko answered and does not know the token (proxy handlers.ts, a 404). Different from a lookup
 * that failed: then Barkley simply could not check it, and it must never be offered for burning.
 */
function hasNoData(token: WalletToken): boolean {
  return token.item.report === null && /no coingecko data/i.test(token.item.error ?? '')
}

function isUnchecked(token: WalletToken): boolean {
  return token.item.report === null && !hasNoData(token)
}

/** Unwanted airdrops: High risk or no data at all, and no real money in them. */
function isJunk(token: WalletToken): boolean {
  const worthless = token.valueUsd === null || token.valueUsd < JUNK_UNDER_USD
  return worthless && (token.verdict === 'high' || hasNoData(token))
}

/** The tokens the card judges, the junk for Clean up, and the ones whose check failed this time. */
export function splitWallet(tokens: readonly WalletToken[]): {
  junk: WalletToken[]
  real: WalletToken[]
  unchecked: WalletToken[]
} {
  return {
    junk: tokens.filter(isJunk),
    real: tokens.filter((token) => !isJunk(token) && !isUnchecked(token)),
    unchecked: tokens.filter(isUnchecked),
  }
}

/** The money in the wallet: priced tokens plus SOL. A token without a price never counts. */
export function walletTotalUsd(tokens: readonly WalletToken[], sol: SolBalance | null): number {
  const tokenSum = tokens.reduce((sum, token) => sum + (token.valueUsd ?? 0), 0)
  return tokenSum + (tokenUsdValue(sol?.amount, sol?.priceUsd) ?? 0)
}

/**
 * The colour and the verdict of the card: the worst verdict among the tokens that hold money.
 * Junk is left out on purpose, so one spam token for a cent cannot paint the whole page red.
 */
export function cardLevel(real: readonly WalletToken[]): RiskLevel {
  if (real.some((token) => token.verdict === 'high')) return 'high'
  if (real.some((token) => token.verdict === 'medium')) return 'medium'
  return 'low'
}

/** The tokens the card speaks of, most money first. Nothing when everything looks fine. */
export function tokensAtLevel(real: readonly WalletToken[], level: RiskLevel): WalletToken[] {
  if (level === 'low') return []
  return real.filter((token) => token.verdict === level)
}

/** The two lines in the card: the count big, what it means below. */
export function cardLines(level: RiskLevel, count: number, total: number): { big: string; small: string } {
  const one = count === 1
  if (level === 'high')
    return { big: `${count} of ${total}`, small: one ? 'token is High risk' : 'tokens are High risk' }
  if (level === 'medium') {
    return { big: `${count} of ${total}`, small: one ? 'token needs a closer look' : 'tokens need a closer look' }
  }
  return { big: `All ${total}`, small: total === 1 ? 'token looks fine' : 'tokens look fine' }
}

/** What closing this many token accounts pays back, in SOL. */
export function junkSolBack(count: number): number {
  return Math.max(0, count) * RENT_PER_TOKEN_ACCOUNT_SOL
}

/** "~0.016" — an estimate, so it wears a tilde wherever it is shown. */
export function solBackText(count: number): string {
  return `~${junkSolBack(count).toFixed(3)}`
}

/** "13 tokens" / "1 token". */
export function tokenCountText(count: number): string {
  return `${count} ${count === 1 ? 'token' : 'tokens'}`
}

/** "$1,284.50" — the wallet's money, always with cents. */
export function usdExact(value: number): string {
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

/** Token balances run from billions to fractions, so they keep their digits instead of becoming "1M". */
export function tokenAmountText(amount: number): string {
  return amount.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

/**
 * The line under a token's name: why Barkley judged it so, as a sentence ("Only $340 in its trading pools").
 * The check's name ("Liquidity") is not a reason, so the detail is used, never the label.
 */
export function tokenReasonText(item: BatchItem): string {
  const report = item.report
  if (!report) return 'No data'
  const signals = report.signals ?? []
  const worst =
    signals.find((signal) => signal.status === 'bad' && signal.critical) ??
    signals.find((signal) => signal.status === 'bad') ??
    signals.find((signal) => signal.status === 'warn')
  return (worst ? firstSentence(worst.detail) : null) ?? firstSentence(report.headline) ?? 'No red flags'
}

/** "Up to 1,000,000 by 7xKX…9fQa" — what a delegate may take, and who it is. */
export function delegateText(approval: TokenApproval): string {
  const much = approval.unlimited || approval.amount === null ? 'all of it' : tokenAmountText(approval.amount)
  return `Up to ${much} by ${shortAddress(approval.delegate)}`
}

/** "High risk. Worth $0.01" — what a junk token is, and how little is at stake. Unknown is never "$0". */
export function junkNote(token: WalletToken): string {
  const what = token.verdict === 'unknown' ? 'No data' : VERDICT[token.verdict].label
  return token.valueUsd === null ? `${what}. Price unknown` : `${what}. Worth ${formatUsdCompact(token.valueUsd)}`
}

const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`

/** What is about to happen, before anything is signed: "Burn 2 tokens. Close 14 accounts. You get ~0.029 SOL back." */
export function cleanupPlanText(burn: number, emptyClose: number, skipped = 0): string {
  const closed = burn + emptyClose
  return [
    burn > 0 ? `Burn ${plural(burn, 'token')}.` : null,
    closed > 0 ? `Close ${plural(closed, 'account')}.` : null,
    `You get ${solBackText(closed)} SOL back.`,
    skipped > 0
      ? `${plural(skipped, 'account')} cannot be cleaned up here and ${skipped === 1 ? 'stays' : 'stay'}.`
      : null,
  ]
    .filter((part) => part !== null)
    .join(' ')
}

/** "Burn 1,000,000 TRT" — one line per token on the review step, with the exact amount that goes. */
export function burnLineText(symbol: string, amount: number): string {
  return `Burn ${tokenAmountText(amount)} ${symbol}`
}

/** "About 0.027 SOL came back." — the rent of the closed accounts, an estimate, so never "you got". */
export function solBackDoneText(closed: number): string {
  return `About ${junkSolBack(closed).toFixed(3)} SOL came back.`
}

/** "3 tokens could not be checked. Pull down to try again." */
export function uncheckedText(count: number): string {
  return `${plural(count, 'token')} could not be checked. Pull down to try again.`
}

/** What happened, afterwards: "12 empty accounts closed. 2 junk tokens burned." */
export function cleanupDoneText(burned: number, emptyClosed: number): string {
  return [
    emptyClosed > 0 ? `${plural(emptyClosed, 'empty account')} closed.` : null,
    burned > 0 ? `${plural(burned, 'junk token')} burned.` : null,
  ]
    .filter((part) => part !== null)
    .join(' ')
}
