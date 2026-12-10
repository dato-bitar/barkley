import type { CoinGeckoClient, ListedPool, PoolList } from './coingecko/client'
import { upstreamFailure } from './handlers'
import { fail, mapWithLimit, ok } from './http'
import { toNumber } from './risk/format'
import { buildReport } from './risk/score'
import type { RiskLevel, Signal } from './risk/types'

const RADAR_CONCURRENCY = 4

// Quote-side assets that sometimes appear as a pool's base token; they are not "new tokens".
const NOT_A_NEW_TOKEN = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
])

export interface RadarItem {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  poolCreatedAt: string | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  priceChange24hPct: number | null
  risk: RiskLevel
  score: number
  topReason: { label: string; detail: string } | null
  /** Radar skips the copycat lookup to save quota; unlisted tokens are therefore never "low" here. */
  impersonationChecked: boolean
}

export interface Radar {
  list: PoolList
  updatedAt: string
  counts: Record<RiskLevel, number>
  items: RadarItem[]
  /** Tokens left out because their data could not be loaded. */
  skipped: number
}

export interface RadarCacheEntry {
  expiresAt: number
  radar: Radar
}

const RADAR_TTL_MS = 120_000

const REASON_RANK = (s: Signal): number => {
  if (s.status === 'bad') return s.critical ? 0 : 1
  if (s.status === 'warn') return 2
  return 3
}

/** The one reason a beginner should read first: critical red flag > red flag > warning. */
export function pickTopReason(signals: readonly Signal[]): RadarItem['topReason'] {
  const top = [...signals].filter((s) => REASON_RANK(s) < 3).sort((a, b) => REASON_RANK(a) - REASON_RANK(b))[0]
  return top ? { label: top.label, detail: top.detail } : null
}

function uniqueTokens(listed: readonly ListedPool[], maxItems: number): ListedPool[] {
  const seen = new Set<string>()
  return listed
    .filter(({ token }) => {
      if (NOT_A_NEW_TOKEN.has(token.address) || seen.has(token.address)) return false
      seen.add(token.address)
      return true
    })
    .slice(0, maxItems)
}

async function toRadarItem(client: CoinGeckoClient, entry: ListedPool, list: PoolList, now: Date): Promise<RadarItem> {
  const info = await client.tokenInfo(entry.token.address)
  // Brand-new unknown tokens have exactly the pool they were listed with, so that pool is the whole truth (and saves
  // CPU and quota). Trending tokens may be days old and have moved pools: judging them by the trending pool alone made
  // the radar say "high, started 5 hours ago" while the detail screen said medium (final review), so they get all
  // pools — as do known tokens, where a fresh BONK pool alone would wrongly flag BONK as brand new.
  const knownToken = !!info.coingecko_coin_id || !!info.gt_verified
  const pools = list === 'new' && !knownToken ? [entry.pool] : await client.tokenPools(entry.token.address)
  const report = buildReport(info, pools, now)
  return {
    address: report.address,
    name: report.name ?? entry.token.name,
    symbol: report.symbol ?? entry.token.symbol,
    imageUrl: report.imageUrl ?? entry.token.imageUrl,
    poolCreatedAt: entry.pool.pool_created_at,
    // Same number as the detail screen (traded SOL/USDC/USDT pools), never one raw, possibly fake-priced reserve.
    liquidityUsd: report.market.liquidityUsd,
    volume24hUsd: toNumber(entry.pool.volume_usd?.h24),
    priceChange24hPct: toNumber(entry.pool.price_change_percentage?.h24),
    risk: report.risk,
    score: report.score,
    topReason: pickTopReason(report.signals),
    impersonationChecked: report.impersonationChecked,
  }
}

function isPoolList(value: string | null): value is PoolList {
  return value === 'trending' || value === 'new'
}

async function buildRadar(client: CoinGeckoClient, list: PoolList, now: Date, maxItems: number): Promise<Radar> {
  const entries = uniqueTokens(await client.listPools(list), maxItems)
  const results = await mapWithLimit(entries, RADAR_CONCURRENCY, async (entry) => {
    try {
      return await toRadarItem(client, entry, list, now)
    } catch (error: unknown) {
      // One broken token must not empty the whole radar.
      console.error('radar item failed', entry.token.address, error)
      return null
    }
  })
  const items = results.filter((item): item is RadarItem => item !== null)
  const counts = { high: 0, medium: 0, low: 0 }
  for (const item of items) counts[item.risk] += 1
  return { list, updatedAt: now.toISOString(), counts, items, skipped: entries.length - items.length }
}

export async function handleRadar(
  client: CoinGeckoClient,
  list: string | null,
  now: Date,
  maxItems: number,
  cache?: Map<string, RadarCacheEntry>,
): Promise<Response> {
  if (!isPoolList(list)) return fail(400, 'List must be "trending" or "new".')
  const key = `${list}:${maxItems}`
  const cached = cache?.get(key)
  if (cached && cached.expiresAt > now.getTime()) return ok(cached.radar)
  let radar: Radar
  try {
    radar = await buildRadar(client, list, now, maxItems)
  } catch (error: unknown) {
    return upstreamFailure(error)
  }
  // Mostly failures (usually the CoinGecko quota): say so instead of showing a misleading, nearly empty radar.
  if (radar.skipped > radar.items.length) {
    return fail(503, 'Too many requests to CoinGecko right now. Try again in a minute.')
  }
  cache?.set(key, { expiresAt: now.getTime() + RADAR_TTL_MS, radar })
  return ok(radar)
}
