// Routing layer: the Worker entry point as Cloudflare calls it, with CoinGecko stubbed via the global fetch.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import worker, { type Env } from '../src/index'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9'
const BASE = 'https://barkley.test'

function upstream(url: string): Response {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
  if (url.includes(`/tokens/${BONK}/info`)) return json(bonkInfo)
  if (url.includes(`/tokens/${BONK}/pools`)) return json(bonkPools)
  if (url.includes('/ohlcv/')) return json({ data: { attributes: { ohlcv_list: [[1, 1, 1, 1, 1, 1]] } } })
  if (url.includes('/trades')) return json({ data: [] })
  if (url.includes('/top_holders')) return json({ data: { attributes: { holders: [] } } })
  if (url.includes('/holders_chart')) return json({ data: { attributes: { token_holders_list: [] } } })
  if (url.includes('/search/pools')) return json({ data: [], included: [] })
  if (url.includes('_pools')) return json({ data: [], included: [] })
  if (url.startsWith('https://rpc.test')) return json({ result: { value: [] } })
  return json({}, 404)
}

function env(overrides: Partial<Env> = {}, allow = true): Env {
  return {
    CG_API_KEY: 'test-key',
    CG_PLAN: 'demo',
    RATE_LIMITER: { limit: vi.fn(async () => ({ success: allow })) } as unknown as RateLimit,
    ...overrides,
  }
}

async function call(path: string, init?: RequestInit, e: Env = env()) {
  const response = await worker.fetch(new Request(`${BASE}${path}`, init), e)
  const body =
    response.status === 204 ? null : ((await response.json()) as { success: boolean; data?: unknown; error?: string })
  return { status: response.status, body, headers: response.headers }
}

const fetchStub = vi.fn(async (input: RequestInfo | URL) => upstream(String(input)))

beforeEach(() => {
  vi.stubGlobal('fetch', fetchStub)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchStub.mockClear()
})

describe('worker routing', () => {
  it('answers health without revealing the plan (security audit #9)', async () => {
    const pro = await call('/v1/health', undefined, env({ CG_PLAN: 'pro' }))
    expect(pro).toMatchObject({ status: 200, body: { success: true, data: { status: 'ok' } } })
    expect(JSON.stringify(pro.body)).not.toMatch(/pro|demo|plan/)
  })

  it('charges a single token report 3 units: info, pools and the copycat search (security audit #1)', async () => {
    const e = env()
    await call(`/v1/token/${BONK}`, undefined, e)
    expect((e.RATE_LIMITER?.limit as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3)
  })

  it('charges the shared quota only for valid requests that reach CoinGecko (final review)', async () => {
    const exhausted = () => ({ limit: vi.fn(async () => ({ success: false })) }) as unknown as RateLimit
    const global = exhausted()
    // Valid report: needs the shared quota, which is exhausted.
    expect((await call(`/v1/token/${BONK}`, undefined, env({ GLOBAL_LIMITER: global }))).status).toBe(429)
    expect((global.limit as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toEqual({ key: 'coingecko' })
    // Health and invalid input never touch the shared quota, so junk traffic cannot lock real users out.
    const untouched = exhausted()
    expect((await call('/v1/health', undefined, env({ GLOBAL_LIMITER: untouched }))).status).toBe(200)
    expect((await call('/v1/token/not-a-mint', undefined, env({ GLOBAL_LIMITER: untouched }))).status).toBe(400)
    expect((await call('/v1/radar?list=hot', undefined, env({ GLOBAL_LIMITER: untouched }))).status).toBe(400)
    expect((untouched.limit as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(0)
  })

  it('handles CORS preflight without touching CoinGecko', async () => {
    const result = await call('/v1/tokens', { method: 'OPTIONS' })
    expect(result.status).toBe(204)
    expect(result.headers.get('access-control-allow-origin')).toBe('*')
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('fails clearly when the API key secret is missing', async () => {
    expect((await call('/v1/health', undefined, env({ CG_API_KEY: '' }))).status).toBe(500)
  })

  it('rejects callers over their rate limit', async () => {
    expect((await call('/v1/health', undefined, env({}, false))).status).toBe(429)
  })

  it('returns 404 for unknown routes and wrong methods', async () => {
    expect((await call('/v1/nope')).status).toBe(404)
    expect((await call(`/v1/token/${BONK}`, { method: 'POST' })).status).toBe(404)
  })

  it('routes token reports', async () => {
    const result = await call(`/v1/token/${BONK}`)
    expect(result.status).toBe(200)
    expect(result.body?.data).toMatchObject({ address: BONK, attribution: 'Data by CoinGecko API' })
  })

  it('routes chart with range, and validates the range', async () => {
    expect((await call(`/v1/token/${BONK}/chart?pool=${POOL}&range=7d`)).status).toBe(200)
    expect(fetchStub.mock.calls.some(([u]) => String(u).includes('aggregate=4&limit=42'))).toBe(true)
    expect((await call(`/v1/token/${BONK}/chart?pool=${POOL}&range=1y`)).status).toBe(400)
  })

  it('routes trades, search and radar', async () => {
    expect((await call(`/v1/token/${BONK}/trades?pool=${POOL}`)).status).toBe(200)
    expect((await call('/v1/search?q=bonk')).status).toBe(200)
    expect((await call('/v1/radar?list=new')).status).toBe(200)
    expect((await call('/v1/radar?list=hot')).status).toBe(400)
  })

  it('routes holders: 404 on the demo plan, data on the pro plan', async () => {
    expect((await call(`/v1/token/${BONK}/holders`)).status).toBe(404)
    const pro = await call(`/v1/token/${BONK}/holders`, undefined, env({ CG_PLAN: 'pro' }))
    expect(pro.status).toBe(200)
    expect(fetchStub.mock.calls.some(([u]) => String(u).startsWith('https://pro-api.coingecko.com/'))).toBe(true)
  })

  it('charges the radar 5 units of the rate limit', async () => {
    const e = env()
    await call('/v1/radar?list=trending', undefined, e)
    expect((e.RATE_LIMITER?.limit as ReturnType<typeof vi.fn>).mock.calls.length).toBe(5)
  })

  it('routes batch and barks, charging 2 units per token', async () => {
    const e = env()
    const post = (path: string, body: unknown) =>
      call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }, e)
    expect((await post('/v1/tokens', { mints: [BONK] })).status).toBe(200)
    expect((await post('/v1/barks', { mints: [BONK], previous: null })).status).toBe(200)
    // 1 + (1×2 − 1) per request
    expect((e.RATE_LIMITER?.limit as ReturnType<typeof vi.fn>).mock.calls.length).toBe(4)
  })

  it('limits batches to 8 tokens on the demo plan and 20 on pro', async () => {
    const mints = Array.from({ length: 9 }, () => BONK)
    const post = (e: Env) =>
      call(
        '/v1/tokens',
        { method: 'POST', body: JSON.stringify({ mints }), headers: { 'content-type': 'application/json' } },
        e,
      )
    expect((await post(env())).status).toBe(400)
    expect((await post(env({ CG_PLAN: 'pro' }))).status).toBe(200)
  })

  it('rejects oversized and malformed bodies', async () => {
    const huge = JSON.stringify({ mints: [BONK], padding: 'x'.repeat(5_000) })
    expect((await call('/v1/tokens', { method: 'POST', body: huge })).status).toBe(400)
    expect((await call('/v1/tokens', { method: 'POST', body: '{not json' })).status).toBe(400)
  })

  it('routes wallet holdings to the private RPC and charges 3 units (request K)', async () => {
    const e = env({ SOLANA_RPC_URL: 'https://rpc.test' })
    const wallet = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'
    const result = await call(`/v1/holdings?owner=${wallet}`, undefined, e)
    expect(result).toMatchObject({
      status: 200,
      body: { data: { owner: wallet, items: [], approvals: [], approvalsTruncated: false, truncated: false } },
    })
    expect(result.body?.data).toHaveProperty('solBalance')
    // CoinGecko has no SOL price in this stub: the wallet still loads, only the price is empty.
    expect(result.body?.data).toMatchObject({ sol: { priceUsd: null }, emptyAccounts: [] })
    expect((e.RATE_LIMITER?.limit as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3)
    // Only the private RPC, plus the SOL price from CoinGecko (K2).
    const urls = fetchStub.mock.calls.map(([url]) => String(url))
    const isPrice = (url: string) => url.startsWith('https://api.coingecko.com/api/v3/simple/price?ids=solana')
    expect(urls.every((url) => url === 'https://rpc.test' || isPrice(url))).toBe(true)
    expect(urls.filter(isPrice)).toHaveLength(1)
    fetchStub.mockClear()
    expect((await call('/v1/holdings?owner=nope', undefined, e)).status).toBe(400)
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('never sends the API key anywhere but the CoinGecko header', async () => {
    const result = await call(`/v1/token/${BONK}`)
    expect(JSON.stringify(result.body)).not.toContain('test-key')
    for (const [url, init] of fetchStub.mock.calls as unknown as [string, RequestInit][]) {
      expect(url).not.toContain('test-key')
      expect(url.startsWith('https://api.coingecko.com/api/v3/')).toBe(true)
      expect((init.headers as Record<string, string>)['x-cg-demo-api-key']).toBe('test-key')
    }
  })
})
