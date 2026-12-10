// One short sentence (≤ 70 characters) for the verdict card: the 1–2 most important reasons, with numbers.
import type { ImpersonatedToken, RiskLevel, Signal, SignalId } from './types'

export const HEADLINE_MAX = 70

type Phrase = (signal: Signal) => string

function compactUsd(value: string | null): string {
  const n = Number((value ?? '').replace(/[$,]/g, ''))
  if (!Number.isFinite(n)) return value ?? ''
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 10_000) return `$${Math.round(n / 1_000)}k`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`
  return `$${Math.round(n)}`
}

const fell = (s: Signal): string => (s.value ?? '').replace(/^[-+]/, '')
// "23/100" reads like a date; "23 of 100", credited to CoinGecko, so nobody takes it for Barkley's own score (request L).
const outOf100 = (s: Signal): string => (s.value ?? '').replace('/100', ' of 100')

// Short phrases per signal and status. Values come from the signal itself, so numbers always match the details below.
const BAD: Record<SignalId, Phrase> = {
  honeypot: () => 'buyers may not be able to sell',
  liquidity: (s) => (s.value === 'No pool' ? 'there is no trading pool' : `only ${compactUsd(s.value)} in its pools`),
  mint_authority: () => 'the creator can still print more',
  freeze_authority: () => 'the creator can freeze your tokens',
  top_holders: (s) => `10 wallets own ${s.value}`,
  developer_holding: (s) => `the creator holds ${s.value}`,
  pool_age: (s) => `it started trading ${s.value} ago`,
  price_crash: (s) => `the price fell ${fell(s)} in 24h`,
  gt_score: (s) => `CoinGecko rates it only ${outOf100(s)}`,
  coingecko_listed: () => 'it is not listed on CoinGecko',
  socials: () => 'it has no website or socials',
}

const WARN: Record<SignalId, Phrase> = {
  ...BAD,
  liquidity: (s) => `only ${compactUsd(s.value)} in its pools`,
  mint_authority: () => 'the issuer can print more',
  freeze_authority: () => 'the issuer can freeze tokens',
  pool_age: (s) => `it is only ${s.value} old`,
  gt_score: (s) => `CoinGecko rates it ${outOf100(s)}`,
}

const rank = (s: Signal): number => (s.status === 'bad' ? (s.critical ? 0 : 1) : s.status === 'warn' ? 2 : 3)

function phraseOf(signal: Signal): string {
  return (signal.status === 'bad' ? BAD : WARN)[signal.id](signal)
}

function sentence(parts: string[]): string {
  const text = parts.length === 2 ? `${parts[0]}, and ${parts[1]}` : (parts[0] ?? '')
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`
}

function fit(text: string): string {
  return text.length <= HEADLINE_MAX ? text : `${text.slice(0, HEADLINE_MAX - 1).trimEnd()}…`
}

function shortName(token: ImpersonatedToken): string {
  return (token.name ?? token.symbol ?? 'token').slice(0, 24)
}

export interface HeadlineInput {
  risk: RiskLevel
  signals: readonly Signal[]
  impersonates: ImpersonatedToken | null
  unverifiedOriginal: boolean
  enoughData: boolean
}

/** The 1–2 most important reasons as one plain sentence; never longer than HEADLINE_MAX, never says "safe". */
export function buildHeadline({ risk, signals, impersonates, unverifiedOriginal, enoughData }: HeadlineInput): string {
  if (impersonates) return fit(`Not the real ${shortName(impersonates)}: a copycat token.`)
  if (unverifiedOriginal) return 'No red flags, but not verified as the original.'
  if (risk === 'low') return 'No red flags in the onchain data.'
  const reasons = [...signals].filter((s) => rank(s) < 3).sort((a, b) => rank(a) - rank(b))
  if (reasons.length === 0)
    return enoughData ? 'Some warning signs. Check the details.' : 'Not enough data yet to judge this token.'
  const [first, second] = reasons.map(phraseOf)
  const two = second ? sentence([first as string, second]) : null
  return fit(two && two.length <= HEADLINE_MAX ? two : sentence([first as string]))
}
