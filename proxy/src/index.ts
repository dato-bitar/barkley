import { type CoinGeckoPlan, createCoinGeckoClient, type MemoryCacheEntry } from './coingecko/client'
import { handleBatch, handleChart, handleHolders, handleSearch, handleToken, handleTrades, MAX_BATCH } from './handlers'
import { handleBarks } from './barks'
import { handleRadar, type RadarCacheEntry } from './radar'
import { fail, ok } from './http'
import { createMintAuthorityReader, type ReaderOptions, withMintAuthorityFallback } from './solana/mint-authorities'

export interface Env {
  CG_API_KEY: string
  CG_PLAN?: string
  /** Cloudflare rate-limit binding; absent in local tests. */
  RATE_LIMITER?: RateLimit
  /** Solana RPC for mint/freeze authority lookups (wrangler.toml: PublicNode, because the public endpoint blocks Workers). */
  SOLANA_RPC_URL?: string
}

const TOKEN_ROUTE = /^\/v1\/token\/([^/]+)$/
const CHART_ROUTE = /^\/v1\/token\/([^/]+)\/chart$/
const TRADES_ROUTE = /^\/v1\/token\/([^/]+)\/trades$/
const HOLDERS_ROUTE = /^\/v1\/token\/([^/]+)\/holders$/
const RADAR_COST = 5
// Demo key: ~30 CoinGecko calls/min for everyone; a cold radar costs 1 + 2 per item. Pro: stay under the
// Workers Free limit of 50 subrequests per request (1 + 2 per item, plus occasional RPC lookups).
const RADAR_MAX_ITEMS_DEMO = 6
const RADAR_MAX_ITEMS_PRO = 15
const MAX_BODY_BYTES = 4_096
const MAX_BARKS_BODY_BYTES = 32_768
// Every token report costs two CoinGecko calls (info + pools), so it costs two units of the caller's rate limit.
const UNITS_PER_TOKEN = 2
// The Demo key allows ~30 calls/min and every token costs 2 calls, so keep demo batches small.
const DEMO_MAX_BATCH = 8

// Lives as long as the isolate; shared across requests on purpose (keys never contain user data or secrets).
const memoryCache = new Map<string, MemoryCacheEntry>()
const inFlight = new Map<string, Promise<string | null>>()
const radarCache = new Map<string, RadarCacheEntry>()
const authorityCache: NonNullable<ReaderOptions['cache']> = new Map()
const rpcOutage = { until: 0 }
const DEFAULT_SOLANA_RPC = 'https://solana-rpc.publicnode.com'

function planFrom(env: Env): CoinGeckoPlan {
  return env.CG_PLAN === 'pro' ? 'pro' : 'demo'
}

async function readJson(request: Request, maxBytes: number = MAX_BODY_BYTES): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (declared > maxBytes) return null
  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > maxBytes) return null
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

function rateLimiter(env: Env, request: Request): (units: number) => Promise<boolean> {
  const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
  return async (units) => {
    if (!env.RATE_LIMITER) return true
    for (let i = 0; i < units; i++) {
      if (!(await env.RATE_LIMITER.limit({ key })).success) return false
    }
    return true
  }
}

const CORS_PREFLIGHT = {
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-origin': '*',
  'access-control-max-age': '86400',
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_PREFLIGHT })
    if (!env.CG_API_KEY) return fail(500, 'Server is missing its CoinGecko API key.')
    const url = new URL(request.url)
    const plan = planFrom(env)
    const consume = rateLimiter(env, request)

    if (!(await consume(1))) return fail(429, 'Slow down a little and try again in a minute.')

    const coingecko = createCoinGeckoClient({
      apiKey: env.CG_API_KEY,
      plan,
      fetch: (input, init) => fetch(input, init),
      memoryCache,
      inFlight,
    })
    // Missing mint/freeze authority data is read straight from the Solana mint account.
    const readAuthorities = createMintAuthorityReader({
      fetch: (input, init) => fetch(input, init),
      rpcUrl: env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC,
      cache: authorityCache,
      outage: rpcOutage,
    })
    const client = withMintAuthorityFallback(coingecko, readAuthorities)
    const now = new Date()

    if (request.method === 'GET' && url.pathname === '/v1/health') return ok({ status: 'ok', plan })
    if (request.method === 'GET' && url.pathname === '/v1/search')
      return handleSearch(client, url.searchParams.get('q'))

    if (request.method === 'GET' && url.pathname === '/v1/radar') {
      // A radar fans out into many CoinGecko calls, so it costs more of the caller's rate limit.
      if (!(await consume(RADAR_COST - 1))) return fail(429, 'Slow down a little and try again in a minute.')
      const maxItems = plan === 'pro' ? RADAR_MAX_ITEMS_PRO : RADAR_MAX_ITEMS_DEMO
      return handleRadar(client, url.searchParams.get('list'), now, maxItems, radarCache)
    }

    const chart = CHART_ROUTE.exec(url.pathname)
    if (request.method === 'GET' && chart?.[1]) {
      return handleChart(client, chart[1], url.searchParams.get('pool'), url.searchParams.get('range'))
    }

    const trades = TRADES_ROUTE.exec(url.pathname)
    if (request.method === 'GET' && trades?.[1]) return handleTrades(client, trades[1], url.searchParams.get('pool'))

    const holders = HOLDERS_ROUTE.exec(url.pathname)
    if (request.method === 'GET' && holders?.[1]) {
      // Two CoinGecko calls (top holders + history), so two units.
      if (!(await consume(UNITS_PER_TOKEN - 1))) return fail(429, 'Slow down a little and try again in a minute.')
      return handleHolders(client, holders[1], plan)
    }

    const token = TOKEN_ROUTE.exec(url.pathname)
    if (request.method === 'GET' && token?.[1]) return handleToken(client, token[1], now)

    if (request.method === 'POST' && url.pathname === '/v1/tokens') {
      const body = await readJson(request)
      const maxBatch = plan === 'pro' ? MAX_BATCH : DEMO_MAX_BATCH
      // One unit was already charged for the request itself.
      return handleBatch(client, body, now, { maxBatch, consume: (tokens) => consume(tokens * UNITS_PER_TOKEN - 1) })
    }

    if (request.method === 'POST' && url.pathname === '/v1/barks') {
      // The previous snapshot travels with the request, so it may be bigger than a plain batch.
      const body = await readJson(request, MAX_BARKS_BODY_BYTES)
      const maxMints = plan === 'pro' ? MAX_BATCH : DEMO_MAX_BATCH
      const mints = Array.isArray((body as { mints?: unknown } | null)?.mints)
        ? (body as { mints: unknown[] }).mints
        : []
      if (!(await consume(Math.min(mints.length, maxMints) * UNITS_PER_TOKEN - 1))) {
        return fail(429, 'Slow down a little and try again in a minute.')
      }
      return handleBarks(client, body, now, maxMints)
    }

    return fail(404, 'Not found.')
  },
} satisfies ExportedHandler<Env>
