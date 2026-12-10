import {
  type CoinGeckoPlan,
  createCoinGeckoClient,
  type InFlightEntry,
  type MemoryCacheEntry,
} from './coingecko/client'
import { handleBarks } from './barks'
import { handleBatch, handleChart, handleHolders, handleSearch, handleToken, handleTrades, MAX_BATCH } from './handlers'
import { fail, isSolanaAddress, ok } from './http'
import { createBudget, type RateLimitBindings, readJsonCapped } from './limits'
import { handleRadar, type RadarCacheEntry } from './radar'
import { createHoldingsReader, handleHoldings, type HoldingsOptions } from './solana/holdings'
import { createMintAuthorityReader, type ReaderOptions, withMintAuthorityFallback } from './solana/mint-authorities'

export interface Env extends RateLimitBindings {
  CG_API_KEY: string
  CG_PLAN?: string
  /** Solana RPC for mint/freeze authority lookups (wrangler.toml: PublicNode, because the public endpoint blocks Workers). */
  SOLANA_RPC_URL?: string
}

const TOKEN_ROUTE = /^\/v1\/token\/([^/]+)$/
const CHART_ROUTE = /^\/v1\/token\/([^/]+)\/chart$/
const TRADES_ROUTE = /^\/v1\/token\/([^/]+)\/trades$/
const HOLDERS_ROUTE = /^\/v1\/token\/([^/]+)\/holders$/

// Rate-limit units ≈ CoinGecko calls, so a caller cannot make the server spend more quota than they pay for.
// A single report: token info + pools + (for unlisted tokens) a copycat search.
const UNITS_PER_REPORT = 3
// Batch, barks and holders: info + pools (or top holders + history) per token.
const UNITS_PER_TOKEN = 2
const RADAR_COST = 5
// Demo key: ~30 CoinGecko calls/min for everyone; a cold radar costs 1 + 1–2 per item. Pro: stay under the
// Workers Free limit of 50 subrequests per request (1 + up to 2 per item, plus the RPC budget below).
const RADAR_MAX_ITEMS_DEMO = 6
const RADAR_MAX_ITEMS_PRO = 15
// Trending costs info + pools per token (new tokens only info), so its list is shorter: same CPU and quota budget.
const RADAR_MAX_TRENDING_PRO = 10
// The Demo key allows ~30 calls/min and every token costs 2 calls, so keep demo batches small.
const DEMO_MAX_BATCH = 8
// Mint-authority lookups per request: 20-token batches use 40 CoinGecko subrequests, so at most 4 more fit under 50.
const RPC_CALLS_PER_REQUEST = 4
const MAX_BODY_BYTES = 4_096
const MAX_BARKS_BODY_BYTES = 32_768
const DEFAULT_SOLANA_RPC = 'https://solana-rpc.publicnode.com'

// Lives as long as the isolate; shared across requests on purpose (keys never contain user data or secrets).
const memoryCache = new Map<string, MemoryCacheEntry>()
const inFlight = new Map<string, InFlightEntry>()
const radarCache = new Map<string, RadarCacheEntry>()
const authorityCache: NonNullable<ReaderOptions['cache']> = new Map()
const rpcOutage = { until: 0 }
const holdingsCache: NonNullable<HoldingsOptions['cache']> = new Map()
// Three RPC calls (Token, Token-2022, SOL balance) plus the SOL price, which CoinGecko serves from a 5-minute cache.
// Charged to the shared quota too, which keeps the RPC plan safe.
const HOLDINGS_COST = 3
const coingeckoBackoff = { until: 0 }

const TOO_MANY = 'Slow down a little and try again in a minute.'
const MIN_QUERY = 2
const MAX_QUERY = 64

function isSearchQuery(query: string | null): boolean {
  const length = (query ?? '').trim().length
  return length >= MIN_QUERY && length <= MAX_QUERY
}

function planFrom(env: Env): CoinGeckoPlan {
  return env.CG_PLAN === 'pro' ? 'pro' : 'demo'
}

const CORS_PREFLIGHT = {
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-origin': '*',
  'access-control-max-age': '86400',
}

function createClient(env: Env, plan: CoinGeckoPlan) {
  const coingecko = createCoinGeckoClient({
    apiKey: env.CG_API_KEY,
    plan,
    fetch: (input, init) => fetch(input, init),
    memoryCache,
    inFlight,
    backoff: coingeckoBackoff,
  })
  // Missing mint/freeze authority data is read straight from the Solana mint account.
  const readAuthorities = createMintAuthorityReader({
    fetch: (input, init) => fetch(input, init),
    rpcUrl: env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC,
    cache: authorityCache,
    outage: rpcOutage,
    budget: { remaining: RPC_CALLS_PER_REQUEST },
  })
  return withMintAuthorityFallback(coingecko, readAuthorities)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_PREFLIGHT })
    if (!env.CG_API_KEY) return fail(500, 'Server is missing its CoinGecko API key.')
    const url = new URL(request.url)
    const plan = planFrom(env)
    const budget = createBudget(env, request.headers.get('cf-connecting-ip'))
    // Every request costs the caller one unit, valid or not.
    if (!(await budget.caller(1))) return fail(429, TOO_MANY)
    // Validated requests that will call CoinGecko additionally pay their full cost from the shared quota.
    const charge = async (units: number) => (await budget.caller(units - 1)) && (await budget.shared(units))

    const client = createClient(env, plan)
    const now = new Date()
    const { pathname } = url

    // Deliberately says nothing about the plan or key: no reason to tell abusers there is a paid key behind it.
    if (request.method === 'GET' && pathname === '/v1/health') return ok({ status: 'ok' })

    if (request.method === 'GET' && pathname === '/v1/search') {
      const query = url.searchParams.get('q')
      if (isSearchQuery(query) && !(await charge(1))) return fail(429, TOO_MANY)
      return handleSearch(client, query)
    }

    if (request.method === 'GET' && pathname === '/v1/radar') {
      const list = url.searchParams.get('list')
      if ((list === 'new' || list === 'trending') && !(await charge(RADAR_COST))) return fail(429, TOO_MANY)
      const proItems = list === 'trending' ? RADAR_MAX_TRENDING_PRO : RADAR_MAX_ITEMS_PRO
      const maxItems = plan === 'pro' ? proItems : RADAR_MAX_ITEMS_DEMO
      return handleRadar(client, list, now, maxItems, radarCache)
    }

    const chart = CHART_ROUTE.exec(pathname)
    if (request.method === 'GET' && chart?.[1]) {
      const pool = url.searchParams.get('pool')
      if (isSolanaAddress(chart[1]) && isSolanaAddress(pool) && !(await charge(1))) return fail(429, TOO_MANY)
      return handleChart(client, chart[1], pool, url.searchParams.get('range'))
    }

    const trades = TRADES_ROUTE.exec(pathname)
    if (request.method === 'GET' && trades?.[1]) {
      const pool = url.searchParams.get('pool')
      if (isSolanaAddress(trades[1]) && isSolanaAddress(pool) && !(await charge(1))) return fail(429, TOO_MANY)
      return handleTrades(client, trades[1], pool)
    }

    const holders = HOLDERS_ROUTE.exec(pathname)
    if (request.method === 'GET' && holders?.[1]) {
      if (plan === 'pro' && isSolanaAddress(holders[1]) && !(await charge(UNITS_PER_TOKEN))) return fail(429, TOO_MANY)
      return handleHolders(client, holders[1], plan)
    }

    if (request.method === 'GET' && pathname === '/v1/holdings') {
      const owner = url.searchParams.get('owner')
      if (isSolanaAddress(owner) && !(await charge(HOLDINGS_COST))) return fail(429, TOO_MANY)
      const read = createHoldingsReader({
        fetch: (input, init) => fetch(input, init),
        rpcUrl: env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC,
        cache: holdingsCache,
        solPriceUsd: () => client.solPriceUsd(),
      })
      return handleHoldings(read, owner)
    }

    const token = TOKEN_ROUTE.exec(pathname)
    if (request.method === 'GET' && token?.[1]) {
      if (isSolanaAddress(token[1]) && !(await charge(UNITS_PER_REPORT))) return fail(429, TOO_MANY)
      return handleToken(client, token[1], now)
    }

    const maxMints = plan === 'pro' ? MAX_BATCH : DEMO_MAX_BATCH
    // Batch and barks charge after their body is validated and deduplicated.
    const chargeTokens = (tokens: number) => charge(tokens * UNITS_PER_TOKEN)

    if (request.method === 'POST' && pathname === '/v1/tokens') {
      const body = await readJsonCapped(request, MAX_BODY_BYTES)
      return handleBatch(client, body, now, { maxBatch: maxMints, consume: chargeTokens })
    }

    if (request.method === 'POST' && pathname === '/v1/barks') {
      // The previous snapshot travels with the request, so it may be bigger than a plain batch.
      const body = await readJsonCapped(request, MAX_BARKS_BODY_BYTES)
      return handleBarks(client, body, now, maxMints, chargeTokens)
    }

    return fail(404, 'Not found.')
  },
} satisfies ExportedHandler<Env>
