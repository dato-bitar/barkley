import { toNumber } from './format'
import {
  coingeckoListedSignal,
  developerHoldingSignal,
  freezeAuthoritySignal,
  gtScoreSignal,
  honeypotSignal,
  liquiditySignal,
  mintAuthoritySignal,
  poolAgeSignal,
  priceCrashSignal,
  socialsSignal,
  topHoldersSignal,
} from './signals'
import { buildHeadline } from './headline'
import { cleanText, MAX_NAME, MAX_SYMBOL, safeImageUrl } from './untrusted'
import { buildLinks } from './links'
import type {
  ImpersonatedToken,
  MarketSnapshot,
  PoolAttributes,
  ReportExtras,
  RiskLevel,
  RiskReport,
  Signal,
  TokenInfoAttributes,
} from './types'

const STATUS_POINTS = { good: 1, warn: 0.5, bad: 0 } as const

const DAY_MS = 24 * 60 * 60 * 1000
const ESTABLISHED_MIN_DAYS = 180
const ESTABLISHED_MIN_LIQUIDITY_USD = 250_000

/**
 * The main pool is the one with the most real trading, NOT the biggest reported reserve:
 * scammers create pools with fake-priced tokens that report billions in "liquidity" (seen on USDC).
 */
function pickTopPool(pools: readonly PoolAttributes[]): PoolAttributes | null {
  const rank = (p: PoolAttributes) => [toNumber(p.volume_usd?.h24) ?? -1, toNumber(p.reserve_in_usd) ?? -1] as const
  return pools.reduce<PoolAttributes | null>((best, pool) => {
    if (!best) return pool
    const [volume, reserve] = rank(pool)
    const [bestVolume, bestReserve] = rank(best)
    return volume > bestVolume || (volume === bestVolume && reserve > bestReserve) ? pool : best
  }, null)
}

// Pools against these have trustworthy prices, so their reported liquidity cannot be inflated by a made-up token.
const TRUSTED_QUOTES = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
])

function otherSide(pool: PoolAttributes, address: string): string | null | undefined {
  return pool.base_token_address === address ? pool.quote_token_address : pool.base_token_address
}

const volumeOf = (pool: PoolAttributes): number => toNumber(pool.volume_usd?.h24) ?? 0
const isTraded = (pool: PoolAttributes): boolean => volumeOf(pool) > 0
// A pool counts for at most this multiple of its daily volume. Legit quiet pools sit far below it (STEP: 24k reserve,
// $76 volume ≈ 316×); a one-sided pool holding only the creator's token plus $1 of wash trading does not.
const MAX_RESERVE_PER_VOLUME = 500

function credibleReserve(pool: PoolAttributes): number | null {
  const reserve = toNumber(pool.reserve_in_usd)
  return reserve === null ? null : Math.min(reserve, volumeOf(pool) * MAX_RESERVE_PER_VOLUME)
}

function sumOf(values: readonly (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null)
  return known.length > 0 ? known.reduce((sum, v) => sum + v, 0) : null
}

/**
 * Money you could actually sell into: the sum of all *traded* pools against SOL/USDC/USDT (aggregators route across
 * them), each capped by its volume. Learned from calibration against live tokens and reviews:
 * - one busy pool alone misleads when trading is thin (STEP: $17 in the busiest pool, $26k overall);
 * - pools against made-up tokens report fake billions (USDC);
 * - dead pools keep stale reserves of the worthless token itself (LIBRA after the rug: $20M with zero trading);
 * - tokens may trade mainly against other assets (JUP, LSTs) while their SOL pool is dead.
 * Order: traded trusted pools → otherwise the busiest traded pool of any pair → otherwise 0 (nothing traded in 24 h).
 */
export function tradableLiquidity(pools: readonly PoolAttributes[], address: string): number | null {
  if (pools.length === 0) return null
  const traded = pools.filter(isTraded)
  const tradedTrusted = traded.filter((p) => TRUSTED_QUOTES.has(otherSide(p, address) ?? ''))
  if (tradedTrusted.length > 0) return sumOf(tradedTrusted.map(credibleReserve))
  const busiest = pickTopPool(traded)
  if (busiest) return credibleReserve(busiest)
  // Pools exist but none traded: a known zero if any reserve is reported, otherwise unknown.
  return pools.some((p) => toNumber(p.reserve_in_usd) !== null) ? 0 : null
}

/** Big, old, listed tokens: concentrated holders are usually exchanges and treasuries, not insiders. */
function isEstablished(info: TokenInfoAttributes, pools: readonly PoolAttributes[], now: Date): boolean {
  const since = oldestCreatedAt(pools)
  const ageDays = since ? (now.getTime() - Date.parse(since)) / DAY_MS : 0
  const liquidity = tradableLiquidity(pools, info.address) ?? 0
  return !!info.coingecko_coin_id && ageDays >= ESTABLISHED_MIN_DAYS && liquidity >= ESTABLISHED_MIN_LIQUIDITY_USD
}

/**
 * Pool price change and market cap describe the pool's BASE token. Only pools where our token
 * is the base side can be used for them; otherwise we would rate e.g. SOL's crash for USDC.
 */
function pickMarketPool(pools: readonly PoolAttributes[], address: string): PoolAttributes | null {
  return pickTopPool(pools.filter((p) => p.base_token_address === undefined || p.base_token_address === address))
}

function oldestCreatedAt(pools: readonly PoolAttributes[]): string | null {
  const dates = pools.map((p) => p.pool_created_at).filter((d): d is string => !!d && !Number.isNaN(Date.parse(d)))
  if (dates.length === 0) return null
  return dates.reduce((oldest, d) => (Date.parse(d) < Date.parse(oldest) ? d : oldest))
}

export function computeScore(signals: readonly Signal[]): number {
  const known = signals.filter((s) => s.status !== 'unknown')
  const totalWeight = known.reduce((sum, s) => sum + s.weight, 0)
  if (totalWeight === 0) return 0
  const points = known.reduce((sum, s) => sum + s.weight * STATUS_POINTS[s.status as keyof typeof STATUS_POINTS], 0)
  return Math.round((points / totalWeight) * 100)
}

const REQUIRED_FOR_LOW: readonly Signal['id'][] = ['mint_authority', 'freeze_authority', 'liquidity']
const MIN_KNOWN_WEIGHT_SHARE = 0.6

/** A "low risk" verdict needs enough data; missing data must never look like good news. */
export function hasEnoughData(signals: readonly Signal[]): boolean {
  const required = REQUIRED_FOR_LOW.every((id) => signals.some((s) => s.id === id && s.status !== 'unknown'))
  const total = signals.reduce((sum, s) => sum + s.weight, 0)
  const known = signals.filter((s) => s.status !== 'unknown').reduce((sum, s) => sum + s.weight, 0)
  return required && total > 0 && known / total >= MIN_KNOWN_WEIGHT_SHARE
}

const MAX_BAD_BEFORE_HIGH = 1

export function computeRisk(signals: readonly Signal[], score: number): RiskLevel {
  const hasCriticalBad = signals.some((s) => s.critical && s.status === 'bad')
  const badCount = signals.filter((s) => s.status === 'bad').length
  if (hasCriticalBad || badCount > MAX_BAD_BEFORE_HIGH || score < 45) return 'high'
  if (score >= 75 && badCount === 0 && hasEnoughData(signals)) return 'low'
  return 'medium'
}

const UNVERIFIED_ORIGINAL_SUMMARY =
  'No major red flags, but this token is not listed on CoinGecko and we could not check that it is not a copy. Check the address.'

/** A copycat is always high risk; an unlisted token we could not check is never "low". */
function adjustForImpersonation(
  risk: RiskLevel,
  impersonates: ImpersonatedToken | null,
  impersonationChecked: boolean,
): RiskLevel {
  if (impersonates) return 'high'
  if (!impersonationChecked && risk === 'low') return 'medium'
  return risk
}

function summarize(risk: RiskLevel, signals: readonly Signal[], impersonates: ImpersonatedToken | null): string {
  const redFlags = signals.filter((s) => s.status === 'bad').map((s) => s.label.toLowerCase())
  if (impersonates) {
    const original = impersonates.name ?? impersonates.symbol ?? 'token'
    return `High risk. This is not the real ${original}: it copies the name of a listed token. Check the address.`
  }
  if (risk === 'high') {
    const flags = redFlags.length > 0 ? ` Red flags: ${redFlags.join(', ')}.` : ''
    return `High risk. Think twice before buying.${flags}`
  }
  if (risk === 'medium' && !hasEnoughData(signals)) {
    return 'Not enough data to judge this token yet. Treat it as risky until more is known.'
  }
  if (risk === 'medium') return 'Some warning signs. Read the details before you buy.'
  return 'No major red flags in the onchain data. Still, only invest what you can afford to lose.'
}

function buildMarket(
  topPool: PoolAttributes | null,
  marketPool: PoolAttributes | null,
  tradingSince: string | null,
  holdersCount: number | null,
  liquidityUsd: number | null,
): MarketSnapshot {
  // token_price_usd is the price of the queried token on either side; base_token_price_usd only when it is the base.
  const price = topPool?.token_price_usd ?? (topPool === marketPool ? topPool?.base_token_price_usd : null)
  return {
    priceUsd: toNumber(price),
    priceChange24hPct: toNumber(marketPool?.price_change_percentage?.h24),
    // Same number the liquidity signal judges, so the screen and the verdict never disagree.
    liquidityUsd,
    topPoolLiquidityUsd: toNumber(topPool?.reserve_in_usd),
    volume24hUsd: toNumber(topPool?.volume_usd?.h24),
    marketCapUsd: toNumber(marketPool?.market_cap_usd) ?? toNumber(marketPool?.fdv_usd),
    topPoolAddress: topPool?.address ?? null,
    topPoolName: topPool?.name ?? null,
    tradingSince,
    buys24h: toNumber(topPool?.transactions?.h24?.buys),
    sells24h: toNumber(topPool?.transactions?.h24?.sells),
    holdersCount,
  }
}

export function buildSignals(info: TokenInfoAttributes, pools: readonly PoolAttributes[], now: Date): Signal[] {
  return [
    honeypotSignal(info),
    liquiditySignal(pools.length > 0, tradableLiquidity(pools, info.address)),
    mintAuthoritySignal(info),
    freezeAuthoritySignal(info),
    topHoldersSignal(info, isEstablished(info, pools, now)),
    developerHoldingSignal(info),
    poolAgeSignal(oldestCreatedAt(pools), now),
    priceCrashSignal(pickMarketPool(pools, info.address)),
    gtScoreSignal(info),
    coingeckoListedSignal(info),
    socialsSignal(info),
  ]
}

export function buildReport(
  info: TokenInfoAttributes,
  pools: readonly PoolAttributes[],
  now: Date,
  extras: ReportExtras = {},
): RiskReport {
  const signals = buildSignals(info, pools, now)
  const score = computeScore(signals)
  const impersonates = extras.impersonates ?? null
  const impersonationChecked = !!info.coingecko_coin_id || !!info.gt_verified || extras.impersonationChecked === true
  const baseRisk = computeRisk(signals, score)
  const risk = adjustForImpersonation(baseRisk, impersonates, impersonationChecked)
  const unverifiedOriginal = !impersonates && risk !== baseRisk
  return {
    address: info.address,
    name: cleanText(info.name, MAX_NAME),
    symbol: cleanText(info.symbol, MAX_SYMBOL),
    imageUrl: safeImageUrl(info.image_url),
    risk,
    score,
    headline: buildHeadline({ risk, signals, impersonates, unverifiedOriginal, enoughData: hasEnoughData(signals) }),
    summary: unverifiedOriginal ? UNVERIFIED_ORIGINAL_SUMMARY : summarize(risk, signals, impersonates),
    signals,
    market: buildMarket(
      pickTopPool(pools),
      pickMarketPool(pools, info.address),
      oldestCreatedAt(pools),
      toNumber(info.holders?.count),
      tradableLiquidity(pools, info.address),
    ),
    links: buildLinks(info),
    impersonates,
    impersonationChecked,
    sources: {
      geckoterminal: `https://www.geckoterminal.com/solana/tokens/${info.address}`,
      coingecko: info.coingecko_coin_id ? `https://www.coingecko.com/en/coins/${info.coingecko_coin_id}` : null,
    },
    attribution: 'Data by CoinGecko API',
    generatedAt: now.toISOString(),
  }
}
