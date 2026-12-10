import { describe, expect, it, vi } from 'vitest'

import { createCoinGeckoClient } from '../src/coingecko/client'
import { handleBatch, handleChart, handleSearch, handleToken, MAX_BATCH } from '../src/handlers'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'

const NOW = new Date('2026-12-09T20:00:00Z')
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const UNKNOWN = 'So11111111111111111111111111111111111111112'

type Route = (url: string) => Response

function mockFetch(route: Route) {
  return vi.fn(async (input: RequestInfo | URL) => route(String(input)))
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

const bonkRoute: Route = (url) => {
  if (url.includes(`/tokens/${BONK}/info`)) return json(bonkInfo)
  if (url.includes(`/tokens/${BONK}/pools`)) return json(bonkPools)
  return json({ status: { error_message: 'not found' } }, 404)
}

function clientWith(fetchFn: ReturnType<typeof mockFetch>, plan: 'demo' | 'pro' = 'demo') {
  return createCoinGeckoClient({ apiKey: 'test-key', plan, fetch: fetchFn as unknown as typeof fetch })
}

async function body(response: Response) {
  return (await response.json()) as { success: boolean; data?: unknown; error?: string }
}

describe('handleToken', () => {
  it('returns a report for a known token', async () => {
    const response = await handleToken(clientWith(mockFetch(bonkRoute)), BONK, NOW)
    const parsed = await body(response)
    expect(response.status).toBe(200)
    expect(parsed.success).toBe(true)
    expect((parsed.data as { risk: string }).risk).toBe('low')
  })

  it('sends the demo key header to the demo host', async () => {
    const fetchFn = mockFetch(bonkRoute)
    await handleToken(clientWith(fetchFn), BONK, NOW)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url.startsWith('https://api.coingecko.com/api/v3/onchain/')).toBe(true)
    expect((init.headers as Record<string, string>)['x-cg-demo-api-key']).toBe('test-key')
  })

  it('sends the pro key header to the pro host', async () => {
    const fetchFn = mockFetch(bonkRoute)
    await handleToken(clientWith(fetchFn, 'pro'), BONK, NOW)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url.startsWith('https://pro-api.coingecko.com/api/v3/')).toBe(true)
    expect((init.headers as Record<string, string>)['x-cg-pro-api-key']).toBe('test-key')
  })

  it('rejects invalid addresses without calling CoinGecko', async () => {
    const fetchFn = mockFetch(bonkRoute)
    const response = await handleToken(clientWith(fetchFn), 'not-an-address', NOW)
    expect(response.status).toBe(400)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('returns 404 with a friendly message for unknown tokens', async () => {
    const response = await handleToken(clientWith(mockFetch(bonkRoute)), UNKNOWN, NOW)
    expect(response.status).toBe(404)
    expect((await body(response)).error).toMatch(/not in CoinGecko/)
  })

  it('maps CoinGecko rate limits to 503', async () => {
    const response = await handleToken(clientWith(mockFetch(() => json({}, 429))), BONK, NOW)
    expect(response.status).toBe(503)
  })

  it('treats a token without pools as high risk instead of an error', async () => {
    const route: Route = (url) => (url.includes('/info') ? json(bonkInfo) : json({}, 404))
    const response = await handleToken(clientWith(mockFetch(route)), BONK, NOW)
    expect(response.status).toBe(200)
    expect(((await body(response)).data as { risk: string }).risk).toBe('high')
  })

  it('never leaks the API key in responses', async () => {
    const response = await handleToken(clientWith(mockFetch(() => json({}, 401))), BONK, NOW)
    expect(await response.text()).not.toContain('test-key')
  })
})

describe('copycat detection (API request B)', () => {
  const FAKE = 'BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY'
  function infoDoc(overrides: Record<string, unknown> = {}) {
    const attributes = { ...bonkInfo.data.attributes, address: FAKE, coingecko_coin_id: null, gt_verified: false }
    return { data: { ...bonkInfo.data, attributes: { ...attributes, ...overrides } } }
  }
  const fakeInfo = infoDoc()
  // The copy trades a tiny fraction of the original's volume.
  const fakePools = {
    data: bonkPools.data.map((p) => ({ ...p, attributes: { ...p.attributes, volume_usd: { h24: '900' } } })),
  }
  const searchDoc = {
    data: [
      {
        id: 'real',
        attributes: { name: 'Bonk / SOL', reserve_in_usd: '187092', volume_usd: { h24: '166553' } },
        relationships: { base_token: { data: { id: `solana_${BONK}` } } },
      },
    ],
    included: [
      {
        id: `solana_${BONK}`,
        attributes: { name: 'Bonk', symbol: 'Bonk', image_url: null, coingecko_coin_id: 'bonk' },
      },
    ],
  }
  const route: Route = (url) => {
    if (url.includes(`/tokens/${FAKE}/info`)) return json(fakeInfo)
    if (url.includes(`/tokens/${FAKE}/pools`)) return json(fakePools)
    if (url.includes('/search/pools')) return json(searchDoc)
    return bonkRoute(url)
  }
  const withInfo =
    (doc: unknown, pools: unknown = fakePools): Route =>
    (url) => {
      if (url.includes(`/tokens/${FAKE}/info`)) return json(doc)
      if (url.includes(`/tokens/${FAKE}/pools`)) return json(pools)
      return route(url)
    }
  type Report = { risk: string; impersonates: { address: string } | null; impersonationChecked: boolean }

  it('flags an unlisted token named like a listed one and links the original', async () => {
    const response = await handleToken(clientWith(mockFetch(route)), FAKE, NOW)
    const report = (await body(response)).data as { risk: string; impersonates: { address: string } | null }
    expect(report.impersonates?.address).toBe(BONK)
    expect(report.risk).toBe('high')
  })

  it('does not search for listed tokens', async () => {
    const fetchFn = mockFetch(route)
    const response = await handleToken(clientWith(fetchFn), BONK, NOW)
    expect(((await body(response)).data as { impersonates: unknown }).impersonates).toBeNull()
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/search/'))).toBe(false)
  })

  it('still returns the report when the copycat search fails, but never as low risk (review fix)', async () => {
    const failingSearch: Route = (url) => (url.includes('/search/pools') ? json({}, 429) : route(url))
    const response = await handleToken(clientWith(mockFetch(failingSearch)), FAKE, NOW)
    const report = (await body(response)).data as Report
    expect(response.status).toBe(200)
    expect(report.impersonationChecked).toBe(false)
    expect(report.risk).not.toBe('low')
  })

  it('does not flag a token that only shares a generic symbol with a listed one (review fix)', async () => {
    const response = await handleToken(clientWith(mockFetch(withInfo(infoDoc({ name: 'Bonkers Arcade' })))), FAKE, NOW)
    expect(((await body(response)).data as Report).impersonates).toBeNull()
  })

  it('does not flag an unlisted token that trades as much as the listed one (review fix)', async () => {
    const response = await handleToken(clientWith(mockFetch(withInfo(fakeInfo, bonkPools))), FAKE, NOW)
    expect(((await body(response)).data as Report).impersonates).toBeNull()
  })

  it('never flags GeckoTerminal-verified tokens (review fix)', async () => {
    const fetchFn = mockFetch(withInfo(infoDoc({ gt_verified: true })))
    const response = await handleToken(clientWith(fetchFn), FAKE, NOW)
    expect(((await body(response)).data as Report).impersonates).toBeNull()
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/search/'))).toBe(false)
  })

  it('sees through full-width letters and invisible characters (review fix)', async () => {
    const disguised = infoDoc({ name: 'Ｂｏｎｋ​', symbol: 'Ｂｏｎｋ' })
    const response = await handleToken(clientWith(mockFetch(withInfo(disguised))), FAKE, NOW)
    expect(((await body(response)).data as Report).impersonates?.address).toBe(BONK)
  })
})

describe('client quota protection (security audit #1, #3, #8)', () => {
  const make = (fetchFn: ReturnType<typeof mockFetch>, extra: Record<string, unknown> = {}) =>
    createCoinGeckoClient({ apiKey: 'k', plan: 'demo', fetch: fetchFn as unknown as typeof fetch, ...extra })

  it('pauses all CoinGecko calls after a 429 so the shared quota can recover', async () => {
    const fetchFn = mockFetch(() => json({}, 429))
    const backoff = { until: 0 }
    const client = make(fetchFn, { backoff })
    expect((await handleToken(client, BONK, NOW)).status).toBe(503)
    const callsAfterFirst = fetchFn.mock.calls.length
    expect((await handleToken(client, UNKNOWN, NOW)).status).toBe(503)
    expect(fetchFn.mock.calls.length).toBe(callsAfterFirst) // no new upstream call during the pause
    expect(backoff.until).toBeGreaterThan(Date.now())
  })

  it('still serves cached data during the pause', async () => {
    const memoryCache = new Map()
    const backoff = { until: 0 }
    const client = make(mockFetch(bonkRoute), { memoryCache, backoff })
    await handleToken(client, BONK, NOW)
    backoff.until = Date.now() + 60_000
    expect((await handleToken(client, BONK, NOW)).status).toBe(200)
  })

  it('ignores a shared request that is older than the timeout (its caller may be gone)', async () => {
    const inFlight = new Map([
      [`/onchain/networks/solana/tokens/${BONK}/info`, { promise: new Promise(() => undefined), startedAt: 0 }],
    ])
    const response = await handleToken(make(mockFetch(bonkRoute), { inFlight }), BONK, NOW)
    expect(response.status).toBe(200)
  })

  it('evicts old entries once the cache passes its byte budget', async () => {
    const memoryCache = new Map(
      Array.from({ length: 3 }, (_, i) => [`/old/${i}`, { value: {}, bytes: 8 * 1024 * 1024, expiresAt: Infinity }]),
    )
    await handleToken(make(mockFetch(bonkRoute), { memoryCache }), BONK, NOW)
    const total = [...memoryCache.values()].reduce((sum, e) => sum + (e as { bytes: number }).bytes, 0)
    expect(total).toBeLessThanOrEqual(16 * 1024 * 1024)
    expect(memoryCache.has('/old/0')).toBe(false)
  })

  it('shares one upstream call between concurrent identical requests', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      await gate
      return bonkRoute(String(input))
    })
    const client = createCoinGeckoClient({
      apiKey: 'k',
      plan: 'demo',
      fetch: fetchFn as unknown as typeof fetch,
      inFlight: new Map(),
    })
    const both = Promise.all([client.tokenInfo(BONK), client.tokenInfo(BONK)])
    release()
    await both
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('remembers unknown tokens for a minute instead of asking again', async () => {
    const fetchFn = mockFetch(bonkRoute)
    const client = createCoinGeckoClient({
      apiKey: 'k',
      plan: 'demo',
      fetch: fetchFn as unknown as typeof fetch,
      memoryCache: new Map(),
    })
    await handleToken(client, UNKNOWN, NOW)
    const callsAfterFirst = fetchFn.mock.calls.length
    expect((await handleToken(client, UNKNOWN, NOW)).status).toBe(404)
    expect(fetchFn.mock.calls.length).toBe(callsAfterFirst)
  })
})

describe('memory cache', () => {
  it('serves repeated requests without calling CoinGecko again', async () => {
    const fetchFn = mockFetch(bonkRoute)
    const client = createCoinGeckoClient({
      apiKey: 'test-key',
      plan: 'demo',
      fetch: fetchFn as unknown as typeof fetch,
      memoryCache: new Map(),
    })
    await handleToken(client, BONK, NOW)
    await handleToken(client, BONK, NOW)
    expect(fetchFn).toHaveBeenCalledTimes(2) // info + pools, once each
  })

  it('does not cache errors', async () => {
    let calls = 0
    const fetchFn = mockFetch((url) => (++calls <= 2 ? json({}, 429) : bonkRoute(url)))
    const client = createCoinGeckoClient({
      apiKey: 'test-key',
      plan: 'demo',
      fetch: fetchFn as unknown as typeof fetch,
      memoryCache: new Map(),
    })
    expect((await handleToken(client, BONK, NOW)).status).toBe(503)
    expect((await handleToken(client, BONK, NOW)).status).toBe(200)
  })
})

describe('handleSearch', () => {
  it('validates the query length', async () => {
    expect((await handleSearch(clientWith(mockFetch(bonkRoute)), 'a')).status).toBe(400)
    expect((await handleSearch(clientWith(mockFetch(bonkRoute)), null)).status).toBe(400)
  })

  it('dedupes tokens and sorts by liquidity', async () => {
    const searchDoc = {
      data: [
        {
          id: 'p1',
          attributes: { name: 'A / SOL', reserve_in_usd: '10' },
          relationships: { base_token: { data: { id: `solana_${BONK}` } } },
        },
        {
          id: 'p2',
          attributes: { name: 'A / USDC', reserve_in_usd: '500' },
          relationships: { base_token: { data: { id: `solana_${BONK}` } } },
        },
        {
          id: 'p3',
          attributes: { name: 'B / SOL', reserve_in_usd: '100' },
          relationships: { base_token: { data: { id: `solana_${UNKNOWN}` } } },
        },
      ],
      included: [{ id: `solana_${BONK}`, attributes: { name: 'Bonk', symbol: 'BONK', image_url: null } }],
    }
    const response = await handleSearch(clientWith(mockFetch(() => json(searchDoc))), 'bonk')
    const hits = (await body(response)).data as { address: string; liquidityUsd: number; poolName: string }[]
    expect(hits.map((h) => h.address)).toEqual([BONK, UNKNOWN])
    expect(hits[0]?.poolName).toBe('A / USDC')
  })

  it('ranks by real trading volume so impersonators with fake liquidity sink (seen for "bonk")', async () => {
    const pool = (id: string, token: string, reserve: string, volume: string) => ({
      id,
      attributes: { name: id, reserve_in_usd: reserve, volume_usd: { h24: volume } },
      relationships: { base_token: { data: { id: `solana_${token}` } } },
    })
    const searchDoc = {
      data: [pool('fake', UNKNOWN, '1771369', '900'), pool('real', BONK, '187092', '166553')],
      included: [],
    }
    const response = await handleSearch(clientWith(mockFetch(() => json(searchDoc))), 'bonk')
    const hits = (await body(response)).data as { address: string; volume24hUsd: number }[]
    expect(hits.map((h) => h.address)).toEqual([BONK, UNKNOWN])
    expect(hits[0]?.volume24hUsd).toBe(166553)
  })

  it('ranks CoinGecko-listed tokens above wash-traded impersonators', async () => {
    const pool = (id: string, token: string, volume: string) => ({
      id,
      attributes: { name: id, reserve_in_usd: '100000', volume_usd: { h24: volume } },
      relationships: { base_token: { data: { id: `solana_${token}` } } },
    })
    const searchDoc = {
      data: [pool('washed', UNKNOWN, '7994425'), pool('real', BONK, '166553')],
      included: [
        {
          id: `solana_${BONK}`,
          attributes: { name: 'Bonk', symbol: 'Bonk', image_url: null, coingecko_coin_id: 'bonk' },
        },
      ],
    }
    const response = await handleSearch(clientWith(mockFetch(() => json(searchDoc))), 'bonk')
    const hits = (await body(response)).data as { address: string; listedOnCoinGecko: boolean }[]
    expect(hits.map((h) => h.address)).toEqual([BONK, UNKNOWN])
    expect(hits[0]?.listedOnCoinGecko).toBe(true)
  })
})

describe('handleChart', () => {
  it('requires a valid pool address', async () => {
    expect((await handleChart(clientWith(mockFetch(bonkRoute)), BONK, null)).status).toBe(400)
  })

  it('returns close prices sorted by time', async () => {
    const doc = {
      data: {
        attributes: {
          ohlcv_list: [
            [200, 1, 1, 1, 2, 9],
            [100, 1, 1, 1, 1, 9],
          ],
        },
      },
    }
    const response = await handleChart(clientWith(mockFetch(() => json(doc))), BONK, UNKNOWN)
    expect((await body(response)).data).toEqual([
      { t: 100, c: 1 },
      { t: 200, c: 2 },
    ])
  })
})

describe('handleBatch', () => {
  it('validates the body', async () => {
    const client = clientWith(mockFetch(bonkRoute))
    expect((await handleBatch(client, null, NOW)).status).toBe(400)
    expect((await handleBatch(client, { mints: ['nope'] }, NOW)).status).toBe(400)
    expect((await handleBatch(client, { mints: Array(MAX_BATCH + 1).fill(BONK) }, NOW)).status).toBe(400)
  })

  it('respects a smaller batch limit (demo plan)', async () => {
    const client = clientWith(mockFetch(bonkRoute))
    const response = await handleBatch(client, { mints: [BONK, UNKNOWN] }, NOW, { maxBatch: 1 })
    expect(response.status).toBe(400)
  })

  it('charges the rate limit per token and stops before calling CoinGecko', async () => {
    const fetchFn = mockFetch(bonkRoute)
    const consume = vi.fn(async () => false)
    const response = await handleBatch(clientWith(fetchFn), { mints: [BONK, UNKNOWN] }, NOW, { consume })
    expect(consume).toHaveBeenCalledWith(2)
    expect(response.status).toBe(429)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('returns per-token results and keeps going when one token fails', async () => {
    const response = await handleBatch(clientWith(mockFetch(bonkRoute)), { mints: [BONK, UNKNOWN, BONK] }, NOW)
    const items = (await body(response)).data as { mint: string; report: unknown; error: string | null }[]
    expect(items).toHaveLength(2)
    expect(items[0]?.report).not.toBeNull()
    expect(items[1]?.error).toMatch(/No CoinGecko data/)
  })
})
