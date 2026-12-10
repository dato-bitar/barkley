import { describe, expect, it, vi } from 'vitest'

import { createCoinGeckoClient } from '../src/coingecko/client'
import { handleHolders } from '../src/handlers'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

const topHoldersDoc = {
  data: {
    attributes: {
      last_updated_at: '2026-12-10T06:00:00Z',
      holders: Array.from({ length: 12 }, (_, i) => ({
        rank: i + 1,
        address: `Wallet${i}`.padEnd(32, '1'),
        label: i === 0 ? 'Binance Hot Wallet' : null,
        amount: '1000',
        percentage: String(10 - i * 0.5),
        value: String(1_000_000 - i),
      })),
    },
  },
}

const chartDoc = {
  data: {
    attributes: {
      token_holders_list: [
        ['2026-12-10T00:00:00.000Z', 1015419],
        ['2026-11-14T00:00:00.000Z', 1027130],
      ],
    },
  },
}

function client(route: (url: string) => Response, plan: 'demo' | 'pro' = 'pro') {
  const fetchFn = vi.fn(async (input: RequestInfo | URL) => route(String(input)))
  return { fetchFn, client: createCoinGeckoClient({ apiKey: 'k', plan, fetch: fetchFn as unknown as typeof fetch }) }
}

const ok = (body: unknown) => new Response(JSON.stringify(body))
const both = (url: string) => (url.includes('/top_holders') ? ok(topHoldersDoc) : ok(chartDoc))

type Holders = {
  top: { address: string; percentage: number; label: string | null; valueUsd: number | null }[]
  count: number | null
  history: { t: number; count: number }[]
}

async function data(response: Response): Promise<Holders> {
  return ((await response.json()) as { data: Holders }).data
}

describe('handleHolders (API request E)', () => {
  it('returns the top 10 holders, the holder count and a 30-day history (oldest first)', async () => {
    const { client: c, fetchFn } = client(both)
    const holders = await data(await handleHolders(c, BONK, 'pro'))
    expect(holders.top).toHaveLength(10)
    expect(holders.top[0]).toEqual({
      address: topHoldersDoc.data.attributes.holders[0]?.address,
      percentage: 10,
      label: 'Binance Hot Wallet',
      valueUsd: 1_000_000,
    })
    expect(holders.count).toBe(1015419)
    expect(holders.history.map((p) => p.count)).toEqual([1027130, 1015419])
    expect(String(fetchFn.mock.calls[1]?.[0] ?? fetchFn.mock.calls[0]?.[0])).toContain('pro-api.coingecko.com')
  })

  it('answers 404 without the Analyst plan and does not call CoinGecko', async () => {
    const { client: c, fetchFn } = client(both, 'demo')
    const response = await handleHolders(c, BONK, 'demo')
    expect(response.status).toBe(404)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('still returns the top holders when the history fails', async () => {
    const route = (url: string) =>
      url.includes('/top_holders') ? ok(topHoldersDoc) : new Response('{}', { status: 500 })
    const holders = await data(await handleHolders(client(route).client, BONK, 'pro'))
    expect(holders.top).toHaveLength(10)
    expect(holders.history).toEqual([])
    expect(holders.count).toBeNull()
  })

  it('maps a full outage to an error and validates the address', async () => {
    expect((await handleHolders(client(() => new Response('{}', { status: 429 })).client, BONK, 'pro')).status).toBe(
      503,
    )
    expect((await handleHolders(client(both).client, 'nope', 'pro')).status).toBe(400)
  })

  it('keeps labels short and drops non-numeric values', async () => {
    const weird = {
      data: {
        attributes: {
          holders: [{ address: 'A'.repeat(32), label: 'x'.repeat(200), percentage: 'NaN', value: null }],
        },
      },
    }
    const route = (url: string) => (url.includes('/top_holders') ? ok(weird) : ok(chartDoc))
    const [first] = (await data(await handleHolders(client(route).client, BONK, 'pro'))).top
    expect(first?.label?.length).toBeLessThanOrEqual(40)
    expect(first?.percentage).toBeNull()
    expect(first?.valueUsd).toBeNull()
  })
})
