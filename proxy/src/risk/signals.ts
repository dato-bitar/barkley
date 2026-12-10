import { formatAge, formatPct, formatUsd, toNumber } from './format'
import type { PoolAttributes, Signal, SignalStatus, TokenInfoAttributes } from './types'

const HOUR_MS = 60 * 60 * 1000
const EXTREME_CONCENTRATION_PCT = 90

function make(
  base: Pick<Signal, 'id' | 'label' | 'weight'> & { critical?: boolean },
  status: SignalStatus,
  value: string | null,
  detail: string,
): Signal {
  return { critical: false, ...base, status, value, detail }
}

/** Rates a value against two thresholds. `higherIsBetter` decides the direction. */
function band(value: number, goodAt: number, badAt: number, higherIsBetter: boolean): SignalStatus {
  if (higherIsBetter) return value >= goodAt ? 'good' : value < badAt ? 'bad' : 'warn'
  return value < goodAt ? 'good' : value > badAt ? 'bad' : 'warn'
}

export function honeypotSignal(info: TokenInfoAttributes): Signal {
  const base = { id: 'honeypot', label: 'Can you sell it?', weight: 3, critical: true } as const
  if (info.is_honeypot === 'yes') return make(base, 'bad', 'Honeypot', 'Buyers may be unable to sell this token.')
  if (info.is_honeypot === 'no') return make(base, 'good', 'No honeypot', 'No pattern found that blocks selling.')
  return make(base, 'unknown', null, 'The honeypot check has no result for this token.')
}

function authoritySignal(
  value: string | null | undefined,
  verified: boolean,
  base: Pick<Signal, 'id' | 'label' | 'weight'>,
  texts: { off: string; on: string; onVerified: string },
): Signal {
  const critical = { ...base, critical: true }
  if (value === 'no') return make(critical, 'good', 'Disabled', texts.off)
  if (value === 'yes')
    return make(critical, verified ? 'warn' : 'bad', 'Active', verified ? texts.onVerified : texts.on)
  return make(critical, 'unknown', null, 'No data about this permission.')
}

export function mintAuthoritySignal(info: TokenInfoAttributes, established = false): Signal {
  return authoritySignal(
    info.mint_authority,
    info.gt_verified === true || established,
    { id: 'mint_authority', label: 'New tokens can be created', weight: 2 },
    {
      off: 'The supply is fixed. Nobody can create new tokens.',
      on: 'The creator can still create unlimited new tokens and make yours worth less.',
      onVerified:
        'The issuer can create new tokens. Normal for stablecoins and big established tokens, but it is central control.',
    },
  )
}

export function freezeAuthoritySignal(info: TokenInfoAttributes, established = false): Signal {
  return authoritySignal(
    info.freeze_authority,
    info.gt_verified === true || established,
    { id: 'freeze_authority', label: 'Your tokens can be frozen', weight: 2 },
    {
      off: 'Nobody can freeze the tokens in your wallet.',
      on: 'The creator can freeze your tokens so you cannot sell or move them.',
      onVerified:
        'The issuer can freeze tokens. Normal for stablecoins and big established tokens, but it is central control.',
    },
  )
}

export function liquiditySignal(hasPool: boolean, liquidity: number | null): Signal {
  const base = { id: 'liquidity', label: 'Money in the trading pools', weight: 3, critical: true } as const
  if (!hasPool) return make(base, 'bad', 'No pool', 'No trading pool found. You may not be able to sell.')
  if (liquidity === null) return make(base, 'unknown', null, 'The pool size is not reported yet.')
  const value = formatUsd(liquidity)
  const status = band(liquidity, 100_000, 10_000, true)
  const detail = {
    good: `${value} in its trading pools. Enough to sell normal amounts.`,
    warn: `Only ${value} in its trading pools. Bigger sells will move the price a lot.`,
    bad: `Only ${value} in its trading pools. Selling may be nearly impossible.`,
  }[status as 'good' | 'warn' | 'bad']
  return make(base, status, value, detail)
}

export function topHoldersSignal(info: TokenInfoAttributes, established = false): Signal {
  const base = { id: 'top_holders', label: 'Top 10 wallets own', weight: 2 } as const
  const pct = toNumber(info.holders?.distribution_percentage?.top_10)
  if (pct === null) return make(base, 'unknown', null, 'No holder data yet for this token.')
  const value = formatPct(pct)
  // 90 %+ in ten wallets: the token is effectively owned by a few people (rugged LIBRA 98.8 %, MELANIA 90 %, SLERF 95 %).
  // No exception for "verified" or "established": GeckoTerminal verifies submitted project info, not honesty.
  if (pct >= EXTREME_CONCENTRATION_PCT) {
    const detail = `The 10 largest wallets hold ${value}. A few people own almost everything and can crash the price.`
    return make({ ...base, critical: true }, 'bad', value, detail)
  }
  const status = band(pct, 35, 60, false)
  if (status === 'bad' && established) {
    return make(
      base,
      'warn',
      value,
      `The 10 largest wallets hold ${value}. Normal for big tokens: often exchanges and treasuries.`,
    )
  }
  const detail = {
    good: `The 10 largest wallets hold ${value}. Ownership is spread out.`,
    warn: `The 10 largest wallets hold ${value}. A few sellers could move the price.`,
    bad: `The 10 largest wallets hold ${value}. They could crash the price by selling.`,
  }[status as 'good' | 'warn' | 'bad']
  return make(base, status, value, detail)
}

export function developerHoldingSignal(info: TokenInfoAttributes): Signal {
  const base = { id: 'developer_holding', label: 'Creator still holds', weight: 2 } as const
  const pct = toNumber(info.developer_holding_percentage)
  if (pct === null) return make(base, 'unknown', null, 'No data about the creator wallet.')
  const value = formatPct(pct)
  const status = band(pct, 5, 20, false)
  const detail = {
    good: `The creator holds ${value} of the supply.`,
    warn: `The creator holds ${value}. Watch for large sells.`,
    bad: `The creator holds ${value}. A classic setup for a rug pull.`,
  }[status as 'good' | 'warn' | 'bad']
  return make(base, status, value, detail)
}

export function poolAgeSignal(oldestPoolCreatedAt: string | null, now: Date): Signal {
  // Critical: a token younger than a day is high risk no matter how good the rest looks.
  const base = { id: 'pool_age', label: 'Trading since', weight: 2, critical: true } as const
  const created = oldestPoolCreatedAt ? Date.parse(oldestPoolCreatedAt) : NaN
  if (Number.isNaN(created)) return make(base, 'unknown', null, 'No trading history found.')
  const hours = Math.max(0, (now.getTime() - created) / HOUR_MS)
  const value = formatAge(hours)
  const status = band(hours, 24 * 30, 24, true)
  const detail = {
    good: `Traded for ${value}.`,
    warn: `Only traded for ${value}. Young tokens are riskier.`,
    bad: `Started trading ${value} ago. Most rug pulls happen in the first hours.`,
  }[status as 'good' | 'warn' | 'bad']
  return make(base, status, value, detail)
}

export function priceCrashSignal(topPool: PoolAttributes | null): Signal {
  const base = { id: 'price_crash', label: 'Price last 24h', weight: 1, critical: true } as const
  const change = toNumber(topPool?.price_change_percentage?.h24)
  if (change === null) return make(base, 'unknown', null, 'No price history for the last 24 hours.')
  const value = formatPct(change, true)
  if (change <= -50) return make(base, 'bad', value, `The price fell ${value} in 24 hours. Holders are rushing out.`)
  if (change <= -20) return make(base, 'warn', value, `The price fell ${value} in 24 hours.`)
  return make(base, 'good', value, `The price changed ${value} in 24 hours. No crash.`)
}

export function gtScoreSignal(info: TokenInfoAttributes): Signal {
  const base = { id: 'gt_score', label: 'CoinGecko trust score', weight: 2, critical: true } as const
  const score = toNumber(info.gt_score)
  if (score === null) return make(base, 'unknown', null, 'No trust score yet.')
  const value = `${Math.round(score)}/100`
  const status = band(score, 60, 30, true)
  // Plain words for beginners (request L): "GT Score" is jargon and "23/100" reads like a date. Naming CoinGecko keeps
  // it clear that this is their rating, not Barkley's. First sentence = finding, the rest = what it means.
  const outOf = `${Math.round(score)} of 100`
  const detail = {
    good: `CoinGecko scores it ${outOf}. Pools, trading, holders and project info look solid.`,
    warn: `CoinGecko scores it ${outOf}. Some quality checks are weak.`,
    bad: `CoinGecko scores it only ${outOf}. Most quality checks fail.`,
  }[status as 'good' | 'warn' | 'bad']
  return make(base, status, value, detail)
}

export function coingeckoListedSignal(info: TokenInfoAttributes): Signal {
  const base = { id: 'coingecko_listed', label: 'Listed on CoinGecko', weight: 1 } as const
  if (info.coingecko_coin_id) return make(base, 'good', 'Yes', 'Listed on CoinGecko after their review.')
  return make(base, 'warn', 'No', 'Not listed on CoinGecko yet. Fewer independent checks.')
}

export function socialsSignal(info: TokenInfoAttributes): Signal {
  const base = { id: 'socials', label: 'Website or socials', weight: 1 } as const
  const links = [...(info.websites ?? []), info.twitter_handle, info.telegram_handle, info.discord_url]
  const count = links.filter((link) => typeof link === 'string' && link.length > 0).length
  if (count > 0) return make(base, 'good', `${count} found`, 'The project lists a website or social accounts.')
  return make(base, 'warn', 'None', 'No website or social accounts. Hard to know who is behind it.')
}
