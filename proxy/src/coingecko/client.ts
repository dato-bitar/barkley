import { isSolanaAddress } from '../http'
import type { PoolAttributes, TokenInfoAttributes } from '../risk/types'
import { cleanText, MAX_LABEL, MAX_NAME, MAX_SYMBOL, safeImageUrl } from '../risk/untrusted'

// Solana transaction signatures are 64 bytes, i.e. 86-88 base58 characters.
const TX_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/

export type CoinGeckoPlan = 'demo' | 'pro'

const BASE_URL: Record<CoinGeckoPlan, string> = {
  demo: 'https://api.coingecko.com/api/v3',
  pro: 'https://pro-api.coingecko.com/api/v3',
}
const KEY_HEADER: Record<CoinGeckoPlan, string> = {
  demo: 'x-cg-demo-api-key',
  pro: 'x-cg-pro-api-key',
}

export class UpstreamError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'UpstreamError'
  }
}

export interface SearchHit {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  poolName: string
  liquidityUsd: number | null
  volume24hUsd: number | null
  /** Listed on CoinGecko's main site (reviewed). Impersonators almost never are. */
  listedOnCoinGecko: boolean
}

export interface OhlcvPoint {
  /** Unix seconds. */
  t: number
  /** Close price in USD. */
  c: number
}

export type ChartRange = '24h' | '48h' | '7d' | '30d'
export const CHART_RANGES: readonly ChartRange[] = ['24h', '48h', '7d', '30d']

// Hourly for short ranges, 4-hourly for a week, daily for a month (API request D).
const OHLCV_QUERY: Record<ChartRange, string> = {
  '24h': 'hour?aggregate=1&limit=24',
  '48h': 'hour?aggregate=1&limit=48',
  '7d': 'hour?aggregate=4&limit=42',
  '30d': 'day?aggregate=1&limit=30',
}

export type PoolList = 'trending' | 'new'

export interface ListedPool {
  pool: PoolAttributes
  token: { address: string; name: string | null; symbol: string | null; imageUrl: string | null }
}

export interface Trade {
  /** Unix seconds. */
  t: number
  kind: 'buy' | 'sell'
  amountUsd: number
  wallet: string
  txHash: string
}

export interface CoinGeckoClient {
  tokenInfo(mint: string): Promise<TokenInfoAttributes>
  tokenPools(mint: string): Promise<PoolAttributes[]>
  searchPools(query: string): Promise<SearchHit[]>
  poolOhlcv(pool: string, mint: string, range?: ChartRange): Promise<OhlcvPoint[]>
  listPools(list: PoolList): Promise<ListedPool[]>
  poolTrades(pool: string, mint: string): Promise<Trade[]>
  topHolders(mint: string): Promise<Holder[]>
  holdersHistory(mint: string): Promise<HolderCountPoint[]>
  /** SOL in USD, cached for 5 minutes; null when CoinGecko has no usable price. */
  solPriceUsd(): Promise<number | null>
}

export interface Holder {
  address: string
  percentage: number | null
  /** CoinGecko's label for known wallets (exchanges, treasuries), if any. */
  label: string | null
  valueUsd: number | null
}

export interface HolderCountPoint {
  /** Unix seconds. */
  t: number
  count: number
}

interface IncludedToken {
  name: string
  symbol: string
  image_url: string | null
  coingecko_coin_id?: string | null
}

interface TradeAttributes {
  block_timestamp: string
  kind: string
  volume_in_usd: string
  tx_from_address: string
  tx_hash: string
  is_anomalous?: boolean
}

export interface MemoryCacheEntry {
  expiresAt: number
  /**
   * Parsed, deep-frozen response, or null for a remembered 404 (unknown tokens are probed repeatedly).
   * Stored parsed so warm hits cost no JSON.parse (Workers Free: 10 ms CPU per request); frozen so no caller can
   * change what the next request receives.
   */
  value: unknown
  /** Size of the raw response, for the memory cap. */
  bytes: number
}

export interface InFlightEntry {
  promise: Promise<unknown>
  startedAt: number
}

export interface ClientOptions {
  apiKey: string
  plan: CoinGeckoPlan
  fetch: typeof fetch
  /**
   * Per-isolate cache. The Cloudflare Cache API is a no-op on *.workers.dev and each cache call would
   * count as a subrequest (free plan: 50 per request), so this is the only cache.
   */
  memoryCache?: Map<string, MemoryCacheEntry>
  /** Requests already on their way; concurrent callers share them instead of spending quota twice. */
  inFlight?: Map<string, InFlightEntry>
  /** Shared across requests: after a CoinGecko 429 nobody calls CoinGecko until `until`, so the quota can recover. */
  backoff?: { until: number }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child)
  }
  return value
}

const MEMORY_CACHE_MAX = 500
// Workers isolates have 128 MB; the cache may use a small, fixed share of it whatever the responses look like.
export const MEMORY_CACHE_MAX_BYTES = 16 * 1024 * 1024
// Parsed JSON takes roughly 2–5× the memory of its text; entries are counted at 3× their text size (final review).
const PARSED_MEMORY_FACTOR = 3
const NOT_FOUND_TTL_SECONDS = 60
const UPSTREAM_TIMEOUT_MS = 8_000
// A shared request older than this is treated as lost (its original caller may have disconnected).
const IN_FLIGHT_STALE_MS = UPSTREAM_TIMEOUT_MS + 1_000
const RATE_LIMIT_BACKOFF_MS = 15_000

function rememberInMemory(memory: Map<string, MemoryCacheEntry>, key: string, entry: MemoryCacheEntry): void {
  // Too big to ever fit: do not empty the cache for it.
  if (entry.bytes > MEMORY_CACHE_MAX_BYTES) return
  memory.delete(key) // re-insert so eviction order reflects the latest write
  let bytes = entry.bytes
  for (const cached of memory.values()) bytes += cached.bytes
  // Evict oldest first until both the entry count and the byte budget fit.
  for (const oldest of memory.keys()) {
    if (memory.size < MEMORY_CACHE_MAX && bytes <= MEMORY_CACHE_MAX_BYTES) break
    bytes -= memory.get(oldest)?.bytes ?? 0
    memory.delete(oldest)
  }
  memory.set(key, entry)
}

interface JsonApiResource<T> {
  id: string
  attributes: T
  relationships?: Record<string, { data: { id: string } | null } | undefined>
}

interface JsonApiDocument<T, I = unknown> {
  data: T
  included?: JsonApiResource<I>[]
}

export function createCoinGeckoClient(options: ClientOptions): CoinGeckoClient {
  /** Fetches and parses once; null means 404 (remembered briefly). Other failures throw and are never cached. */
  async function fetchValue(path: string, ttlSeconds: number): Promise<unknown> {
    const response = await options.fetch(`${BASE_URL[options.plan]}${path}`, {
      headers: { accept: 'application/json', [KEY_HEADER[options.plan]]: options.apiKey },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    const now = Date.now()
    if (response.status === 404) {
      if (options.memoryCache) {
        rememberInMemory(options.memoryCache, path, {
          value: null,
          bytes: 0,
          expiresAt: now + NOT_FOUND_TTL_SECONDS * 1000,
        })
      }
      return null
    }
    if (response.status === 429 && options.backoff) options.backoff.until = now + RATE_LIMIT_BACKOFF_MS
    if (!response.ok) throw new UpstreamError(response.status, `CoinGecko responded ${response.status} for ${path}`)
    const text = await response.text()
    const value = deepFreeze(JSON.parse(text) as unknown)
    if (options.memoryCache) {
      rememberInMemory(options.memoryCache, path, {
        value,
        bytes: text.length * PARSED_MEMORY_FACTOR,
        expiresAt: now + ttlSeconds * 1000,
      })
    }
    return value
  }

  async function loadValue(path: string, ttlSeconds: number): Promise<unknown> {
    const now = Date.now()
    const remembered = options.memoryCache?.get(path)
    if (remembered && remembered.expiresAt > now) return remembered.value
    const pending = options.inFlight?.get(path)
    if (pending && now - pending.startedAt < IN_FLIGHT_STALE_MS) return pending.promise
    // Cached data above still works during a backoff; only new upstream calls wait.
    if (options.backoff && options.backoff.until > now) {
      throw new UpstreamError(429, 'CoinGecko quota is recovering')
    }
    const promise = fetchValue(path, ttlSeconds).finally(() => {
      if (options.inFlight?.get(path)?.promise === promise) options.inFlight.delete(path)
    })
    options.inFlight?.set(path, { promise, startedAt: now })
    return promise
  }

  /** Returns a deep-frozen response: read it, never modify it (copy with spread instead). */
  async function get<T>(path: string, ttlSeconds: number): Promise<T> {
    const value = await loadValue(path, ttlSeconds)
    if (value === null) throw new UpstreamError(404, `CoinGecko responded 404 for ${path}`)
    return value as T
  }

  return {
    async solPriceUsd() {
      const doc = await get<{ solana?: { usd?: unknown } }>('/simple/price?ids=solana&vs_currencies=usd', 300)
      const price = doc.solana?.usd
      return typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null
    },

    async tokenInfo(mint) {
      const doc = await get<JsonApiDocument<JsonApiResource<TokenInfoAttributes>>>(
        `/onchain/networks/solana/tokens/${mint}/info`,
        600,
      )
      return doc.data.attributes
    },

    async tokenPools(mint) {
      try {
        const doc = await get<JsonApiDocument<JsonApiResource<PoolAttributes>[]>>(
          `/onchain/networks/solana/tokens/${mint}/pools?page=1`,
          180, // pools change slowly; a longer TTL saves the shared CoinGecko quota
        )
        return doc.data.map((pool) => ({
          ...pool.attributes,
          base_token_address: pool.relationships?.base_token?.data?.id.replace(/^solana_/, '') ?? null,
          quote_token_address: pool.relationships?.quote_token?.data?.id.replace(/^solana_/, '') ?? null,
        }))
      } catch (error: unknown) {
        // A token without any indexed pool is a valid (and risky) state, not an error.
        if (error instanceof UpstreamError && error.status === 404) return []
        throw error
      }
    },

    async searchPools(query) {
      const doc = await get<JsonApiDocument<JsonApiResource<PoolAttributes>[], IncludedToken>>(
        `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`,
        120,
      )
      return toSearchHits(doc)
    },

    async poolOhlcv(pool, mint, range = '48h') {
      const doc = await get<JsonApiDocument<{ attributes: { ohlcv_list: number[][] } }>>(
        `/onchain/networks/solana/pools/${pool}/ohlcv/${OHLCV_QUERY[range]}&currency=usd&token=${mint}`,
        300,
      )
      return doc.data.attributes.ohlcv_list
        .map(([t, , , , c]) => ({ t: Number(t), c: Number(c) }))
        .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.c))
        .sort((a, b) => a.t - b.t)
    },

    async listPools(list) {
      const path = list === 'new' ? 'new_pools' : 'trending_pools'
      const doc = await get<JsonApiDocument<JsonApiResource<PoolAttributes>[], IncludedToken>>(
        `/onchain/networks/solana/${path}?include=base_token&page=1`,
        120,
      )
      return toListedPools(doc)
    },

    async poolTrades(pool, mint) {
      const doc = await get<JsonApiDocument<JsonApiResource<TradeAttributes>[]>>(
        `/onchain/networks/solana/pools/${pool}/trades?token=${mint}`,
        30,
      )
      return doc.data.map((trade) => toTrade(trade.attributes)).filter((trade): trade is Trade => trade !== null)
    },

    // Analyst plan and above only.
    async topHolders(mint) {
      const doc = await get<{ data: { attributes: { holders?: RawHolder[] } } }>(
        `/onchain/networks/solana/tokens/${mint}/top_holders`,
        600,
      )
      return (doc.data.attributes.holders ?? []).map(toHolder)
    },

    async holdersHistory(mint) {
      const doc = await get<{ data: { attributes: { token_holders_list?: [string, number][] } } }>(
        `/onchain/networks/solana/tokens/${mint}/holders_chart?days=30`,
        3_600,
      )
      return (doc.data.attributes.token_holders_list ?? [])
        .map(([time, count]) => ({ t: Math.floor(Date.parse(time) / 1000), count: Number(count) }))
        .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.count))
        .sort((a, b) => a.t - b.t)
    },
  }
}

interface RawHolder {
  address: string
  label?: string | null
  percentage?: string | null
  value?: string | null
}

function finiteNumber(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function toHolder(raw: RawHolder): Holder {
  return {
    address: raw.address,
    percentage: finiteNumber(raw.percentage),
    label: cleanText(raw.label, MAX_LABEL),
    valueUsd: finiteNumber(raw.value),
  }
}

function toListedPools(doc: JsonApiDocument<JsonApiResource<PoolAttributes>[], IncludedToken>): ListedPool[] {
  const tokens = new Map((doc.included ?? []).map((t) => [t.id, t.attributes]))
  return doc.data.flatMap((pool) => {
    const tokenId = pool.relationships?.base_token?.data?.id
    if (!tokenId?.startsWith('solana_')) return []
    const address = tokenId.slice('solana_'.length)
    const token = tokens.get(tokenId)
    return [
      {
        pool: { ...pool.attributes, base_token_address: address },
        token: {
          address,
          name: cleanText(token?.name, MAX_NAME),
          symbol: cleanText(token?.symbol, MAX_SYMBOL),
          imageUrl: safeImageUrl(token?.image_url),
        },
      },
    ]
  })
}

function toTrade(attributes: TradeAttributes): Trade | null {
  if (attributes.is_anomalous) return null
  const t = Date.parse(attributes.block_timestamp) / 1000
  const amountUsd = Number(attributes.volume_in_usd)
  if (!Number.isFinite(t) || !Number.isFinite(amountUsd)) return null
  if (attributes.kind !== 'buy' && attributes.kind !== 'sell') return null
  // Wallet and signature end up in explorer links in the app, so they must be plain base58.
  if (!isSolanaAddress(attributes.tx_from_address) || !TX_SIGNATURE.test(attributes.tx_hash)) return null
  return { t, kind: attributes.kind, amountUsd, wallet: attributes.tx_from_address, txHash: attributes.tx_hash }
}

function toSearchHits(doc: JsonApiDocument<JsonApiResource<PoolAttributes>[], IncludedToken>): SearchHit[] {
  const tokens = new Map((doc.included ?? []).map((t) => [t.id, t.attributes]))
  const byToken = new Map<string, SearchHit>()
  for (const pool of doc.data) {
    const tokenId = pool.relationships?.base_token?.data?.id
    if (!tokenId?.startsWith('solana_')) continue
    const address = tokenId.slice('solana_'.length)
    const hit: SearchHit = {
      address,
      name: cleanText(tokens.get(tokenId)?.name, MAX_NAME),
      symbol: cleanText(tokens.get(tokenId)?.symbol, MAX_SYMBOL),
      imageUrl: safeImageUrl(tokens.get(tokenId)?.image_url),
      poolName: pool.attributes.name,
      liquidityUsd: finiteOrNull(pool.attributes.reserve_in_usd),
      volume24hUsd: finiteOrNull(pool.attributes.volume_usd?.h24),
      listedOnCoinGecko: !!tokens.get(tokenId)?.coingecko_coin_id,
    }
    const existing = byToken.get(address)
    if (!existing || compareHits(hit, existing) < 0) byToken.set(address, hit)
  }
  return [...byToken.values()].sort(compareHits)
}

function finiteOrNull(value: string | null | undefined): number | null {
  const n = Number(value)
  return value !== null && value !== undefined && Number.isFinite(n) ? n : null
}

/**
 * Impersonator tokens ("Bonk" clones) fake liquidity and even volume (wash trading), so search ranks
 * CoinGecko-listed tokens first, then by 24h volume, then liquidity. Best first.
 */
function compareHits(a: SearchHit, b: SearchHit): number {
  if (a.listedOnCoinGecko !== b.listedOnCoinGecko) return a.listedOnCoinGecko ? -1 : 1
  const byVolume = (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0)
  return byVolume !== 0 ? byVolume : (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0)
}
