import { describe, expect, it, vi } from 'vitest'

import { createCoinGeckoClient } from '../src/coingecko/client'
import { handleChart, handleTrades } from '../src/handlers'
import { handleRadar, pickTopReason } from '../src/radar'
import { buildReport } from '../src/risk/score'
import type { TokenInfoAttributes } from '../src/risk/types'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'

const NOW = new Date('2026-12-09T20:00:00Z')
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const FRESH = '4xCmPBaEQLhBnXDGwgP1bpU6yyGVmmBKHNQcDSYRf7WC'
const SOL = 'So11111111111111111111111111111111111111112'
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

function listedPool(id: string, base: string, createdAt: string) {
  return {
    id,
    attributes: {
      address: id,
      name: `${id} / SOL`,
      pool_created_at: createdAt,
      reserve_in_usd: '50000',
      volume_usd: { h24: '120000' },
      price_change_percentage: { h24: '-12' },
      transactions: { h24: { buys: 10, sells: 5 } },
    },
    relationships: { base_token: { data: { id: `solana_${base}` } } },
  }
}

const newPoolsDoc = {
  data: [
    listedPool('p-fresh', FRESH, '2026-12-09T19:30:00Z'),
    listedPool('p-fresh-2', FRESH, '2026-12-09T19:40:00Z'), // same token twice → deduped
    listedPool('p-sol', SOL, '2026-12-09T19:45:00Z'), // quote-like token as base → skipped
    listedPool('p-bonk', BONK, '2026-12-09T19:50:00Z'),
  ],
  included: [{ id: `solana_${FRESH}`, attributes: { name: 'Fresh', symbol: 'FRSH', image_url: null } }],
}

function freshInfo() {
  const attributes = { ...bonkInfo.data.attributes, address: FRESH, coingecko_coin_id: null, gt_verified: false }
  return { data: { attributes: { ...attributes, gt_score: 20 } } }
}

function route(url: string): Response {
  if (url.includes('/new_pools') || url.includes('/trending_pools')) return json(newPoolsDoc)
  if (url.includes(`/tokens/${FRESH}/info`)) return json(freshInfo())
  if (url.includes(`/tokens/${BONK}/info`)) return json(bonkInfo)
  if (url.includes(`/tokens/${BONK}/pools`)) return json(bonkPools)
  return json({}, 404)
}

function client(fetchImpl: (url: string) => Response = route) {
  const fetchFn = vi.fn(async (input: RequestInfo | URL) => fetchImpl(String(input)))
  return {
    fetchFn,
    client: createCoinGeckoClient({ apiKey: 'k', plan: 'demo', fetch: fetchFn as unknown as typeof fetch }),
  }
}

async function data<T>(response: Response): Promise<T> {
  return ((await response.json()) as { data: T }).data
}

interface RadarBody {
  list: string
  counts: { high: number; medium: number; low: number }
  items: { address: string; risk: string; topReason: { label: string } | null; poolCreatedAt: string }[]
}

describe('handleRadar (API request A)', () => {
  it('rejects unknown lists', async () => {
    expect((await handleRadar(client().client, 'hot', NOW, 10)).status).toBe(400)
  })

  it('returns deduped tokens with verdicts, skipping SOL/USDC-like base tokens', async () => {
    const body = await data<RadarBody>(await handleRadar(client().client, 'new', NOW, 10))
    expect(body.list).toBe('new')
    expect(body.items.map((i) => i.address)).toEqual([FRESH, BONK])
    expect(body.items[0]?.risk).toBe('high')
    expect(body.items[0]?.topReason).not.toBeNull()
    expect(body.counts.high + body.counts.medium + body.counts.low).toBe(2)
  })

  it('uses only the listed pool for unknown tokens and loads all pools only for known ones (new and trending)', async () => {
    const newRun = client()
    await handleRadar(newRun.client, 'new', NOW, 10)
    expect(newRun.fetchFn.mock.calls.some(([u]) => String(u).includes(`/tokens/${FRESH}/pools`))).toBe(false)

    const trendingRun = client()
    await handleRadar(trendingRun.client, 'trending', NOW, 10)
    expect(trendingRun.fetchFn.mock.calls.some(([u]) => String(u).includes(`/tokens/${BONK}/pools`))).toBe(true)
    // CPU and quota: unknown trending tokens are judged by the pool they trend with (review: 60 ms CPU on the free plan).
    expect(trendingRun.fetchFn.mock.calls.some(([u]) => String(u).includes(`/tokens/${FRESH}/pools`))).toBe(false)
  })

  it('does not flag an established token just because it opened a new pool (review fix)', async () => {
    const run = client()
    const body = await data<RadarBody>(await handleRadar(run.client, 'new', NOW, 10))
    expect(run.fetchFn.mock.calls.some(([u]) => String(u).includes(`/tokens/${BONK}/pools`))).toBe(true)
    expect(body.items.find((i) => i.address === BONK)?.risk).toBe('low')
  })

  it('serves a cached radar for two minutes (review fix: quota)', async () => {
    const run = client()
    const cache = new Map()
    await handleRadar(run.client, 'new', NOW, 10, cache)
    const calls = run.fetchFn.mock.calls.length
    await handleRadar(run.client, 'new', new Date(NOW.getTime() + 60_000), 10, cache)
    expect(run.fetchFn.mock.calls.length).toBe(calls)
    await handleRadar(run.client, 'new', new Date(NOW.getTime() + 180_000), 10, cache)
    expect(run.fetchFn.mock.calls.length).toBeGreaterThan(calls)
  })

  it('returns 503 instead of a misleading empty radar when most tokens fail (review fix)', async () => {
    const failing = (url: string) => (url.includes('/info') ? json({}, 429) : route(url))
    expect((await handleRadar(client(failing).client, 'new', NOW, 10)).status).toBe(503)
  })

  it('respects the item limit', async () => {
    const body = await data<RadarBody>(await handleRadar(client().client, 'new', NOW, 1))
    expect(body.items).toHaveLength(1)
  })

  it('skips a token whose data fails instead of failing the whole radar', async () => {
    const failing = (url: string) => (url.includes(`/tokens/${FRESH}/info`) ? json({}, 500) : route(url))
    const response = await handleRadar(client(failing).client, 'new', NOW, 10)
    expect(response.status).toBe(200)
    const body = await data<RadarBody & { skipped: number }>(response)
    expect(body.items.map((i) => i.address)).toEqual([BONK])
    expect(body.skipped).toBe(1)
  })

  it('maps a CoinGecko outage of the list itself to an error', async () => {
    const response = await handleRadar(client(() => json({}, 429)).client, 'new', NOW, 10)
    expect(response.status).toBe(503)
  })
})

describe('pickTopReason', () => {
  it('prefers critical red flags, then other red flags, then warnings', () => {
    const fresh = { ...(bonkInfo.data.attributes as TokenInfoAttributes), gt_score: 10 }
    const report = buildReport(fresh, [], NOW)
    expect(pickTopReason(report.signals)?.label).toBe('Money in the trading pools')
  })

  it('returns null when everything is fine', () => {
    const report = buildReport(bonkInfo.data.attributes as TokenInfoAttributes, [], NOW)
    const allGood = report.signals.map((s) => ({ ...s, status: 'good' as const }))
    expect(pickTopReason(allGood)).toBeNull()
  })
})

describe('handleChart ranges (API request D)', () => {
  it.each([
    ['24h', 'ohlcv/hour?aggregate=1&limit=24'],
    ['7d', 'ohlcv/hour?aggregate=4&limit=42'],
    ['30d', 'ohlcv/day?aggregate=1&limit=30'],
    [null, 'ohlcv/hour?aggregate=1&limit=48'],
  ])('range %s → %s', async (range, expected) => {
    const run = client(() => json({ data: { attributes: { ohlcv_list: [[1, 1, 1, 1, 1, 1]] } } }))
    await handleChart(run.client, BONK, POOL, range)
    expect(String(run.fetchFn.mock.calls[0]?.[0])).toContain(expected)
  })

  it('rejects unknown ranges', async () => {
    expect((await handleChart(client().client, BONK, POOL, '1y')).status).toBe(400)
  })
})

describe('handleTrades (API request F)', () => {
  const tradesDoc = {
    data: Array.from({ length: 12 }, (_, i) => ({
      id: `t${i}`,
      attributes: {
        block_timestamp: `2026-12-09T19:${String(10 + i).padStart(2, '0')}:00Z`,
        kind: i % 2 === 0 ? 'buy' : 'sell',
        volume_in_usd: '6.55',
        tx_from_address: 'HHLAPTEVkvSkPTMQn7oTtcb6Ud9FYbNAbEEVg7MwaSEq',
        tx_hash: `${'3'.repeat(86)}${'ABCDEFGHJKLMN'[i]}x`,
        is_anomalous: i === 0,
      },
    })),
  }

  it('returns the 10 most recent non-anomalous trades, newest first', async () => {
    const run = client(() => json(tradesDoc))
    const trades = await data<{ t: number; kind: string; amountUsd: number }[]>(
      await handleTrades(run.client, BONK, POOL),
    )
    expect(trades).toHaveLength(10)
    expect(trades[0]?.t).toBeGreaterThan(trades[9]?.t ?? Infinity)
    expect(trades[0]?.amountUsd).toBe(6.55)
    expect(String(run.fetchFn.mock.calls[0]?.[0])).toContain(`token=${BONK}`)
  })

  it('validates addresses', async () => {
    expect((await handleTrades(client().client, BONK, null)).status).toBe(400)
  })

  it('drops trades whose wallet or signature is not plain base58 (security audit #6)', async () => {
    const valid = tradesDoc.data[1]!.attributes
    const doc = {
      data: [
        { id: 'ok', attributes: valid },
        { id: 'bad-wallet', attributes: { ...valid, tx_from_address: 'javascript:alert(1)' } },
        { id: 'bad-hash', attributes: { ...valid, tx_hash: '../../evil' } },
      ],
    }
    const trades = await data<unknown[]>(await handleTrades(client(() => json(doc)).client, BONK, POOL))
    expect(trades).toHaveLength(1)
  })
})
