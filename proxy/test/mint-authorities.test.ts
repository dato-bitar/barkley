import { describe, expect, it, vi } from 'vitest'

import { createCoinGeckoClient } from '../src/coingecko/client'
import { handleToken } from '../src/handlers'
import {
  createMintAuthorityReader,
  withChainAuthorities,
  withMintAuthorityFallback,
} from '../src/solana/mint-authorities'
import type { TokenInfoAttributes } from '../src/risk/types'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'

const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const RPC = 'https://rpc.test'

function rpcAnswer(owner: string, mintAuthority: string | null, freezeAuthority: string | null) {
  return { result: { value: { owner, data: { parsed: { type: 'mint', info: { mintAuthority, freezeAuthority } } } } } }
}

function reader(answer: unknown, status = 200) {
  const fetchFn = vi.fn(async () => new Response(JSON.stringify(answer), { status }))
  return {
    fetchFn,
    read: createMintAuthorityReader({ fetch: fetchFn as unknown as typeof fetch, rpcUrl: RPC, cache: new Map() }),
  }
}

const unknownInfo = {
  ...(bonkInfo.data.attributes as TokenInfoAttributes),
  mint_authority: null,
  freeze_authority: null,
}

describe('mint authorities from the chain', () => {
  it('reads active authorities of a Token-2022 mint (PYUSD)', async () => {
    const { read, fetchFn } = reader(rpcAnswer(TOKEN_2022, 'DRXA1H9SjZPyPCEeuAWpfwk8GqVW6dZsKFAtdfpFwApX', 'freezer'))
    expect(await read(PYUSD)).toEqual({ mintAuthority: true, freezeAuthority: true })
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(RPC)
    expect(JSON.parse(String(init.body))).toMatchObject({
      method: 'getAccountInfo',
      params: [PYUSD, { encoding: 'jsonParsed' }],
    })
  })

  it('reads disabled authorities as false', async () => {
    const { read } = reader(rpcAnswer('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', null, null))
    expect(await read(PYUSD)).toEqual({ mintAuthority: false, freezeAuthority: false })
  })

  it('rejects accounts that are not token mints', async () => {
    expect(await reader(rpcAnswer('11111111111111111111111111111111', null, null)).read(PYUSD)).toBeNull()
    expect(await reader({ result: { value: null } }).read(PYUSD)).toBeNull()
  })

  it('returns null on RPC outages and does not cache them', async () => {
    const { read, fetchFn } = reader({}, 429)
    expect(await read(PYUSD)).toBeNull()
    await read(PYUSD)
    // Two lookups, each with one retry for the rate limit, and nothing cached in between.
    expect(fetchFn).toHaveBeenCalledTimes(4)
  })

  it('retries once after a hiccup (timeout, rate limit, server error) and then succeeds', async () => {
    let calls = 0
    const fetchFn = vi.fn(async () =>
      ++calls === 1
        ? new Response('{}', { status: 503 })
        : new Response(JSON.stringify(rpcAnswer(TOKEN_2022, null, null))),
    )
    const read = createMintAuthorityReader({ fetch: fetchFn as unknown as typeof fetch, rpcUrl: RPC })
    expect(await read(PYUSD)).toEqual({ mintAuthority: false, freezeAuthority: false })
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('stops at the per-request RPC budget, so big requests stay under 50 subrequests (security audit #7)', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(rpcAnswer(TOKEN_2022, null, null))))
    const read = createMintAuthorityReader({
      fetch: fetchFn as unknown as typeof fetch,
      rpcUrl: RPC,
      budget: { remaining: 2 },
    })
    const mints = ['A', 'B', 'C', 'D'].map((c) => c.repeat(32))
    const results = await Promise.all(mints.map((m) => read(m)))
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(results.filter((r) => r === null)).toHaveLength(2)
  })

  it('pauses the RPC for 30 s after it failed twice, so reports do not keep waiting for timeouts (review fix)', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 503 }))
    const outage = { until: 0 }
    const read = createMintAuthorityReader({ fetch: fetchFn as unknown as typeof fetch, rpcUrl: RPC, outage })
    expect(await read(PYUSD)).toBeNull()
    expect(await read('nosXBVoaCTtYdLvKY6Csb4AC8JCdQKKAaWYtx2ZMoo7')).toBeNull()
    expect(fetchFn).toHaveBeenCalledTimes(2) // first lookup + its retry; the second lookup is skipped
    expect(outage.until).toBeGreaterThan(Date.now())
  })

  it('does not retry a refusal that will not change (403 from the public RPC for Cloudflare)', async () => {
    const { read, fetchFn } = reader({}, 403)
    expect(await read(PYUSD)).toBeNull()
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('does not cache "not a mint" answers, so a transient oddity cannot stick for 10 minutes', async () => {
    const { read, fetchFn } = reader({ result: { value: null } })
    await read(PYUSD)
    await read(PYUSD)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('caches successful lookups', async () => {
    const { read, fetchFn } = reader(rpcAnswer(TOKEN_2022, null, null))
    await read(PYUSD)
    await read(PYUSD)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('keeps revoked authorities for 24 h but active ones only for 10 min (final review)', async () => {
    const cache = new Map()
    const revoked = createMintAuthorityReader({
      fetch: vi.fn(
        async () => new Response(JSON.stringify(rpcAnswer(TOKEN_2022, null, null))),
      ) as unknown as typeof fetch,
      rpcUrl: RPC,
      cache,
    })
    await revoked('NOS'.padEnd(32, '1'))
    const active = createMintAuthorityReader({
      fetch: vi.fn(
        async () => new Response(JSON.stringify(rpcAnswer(TOKEN_2022, 'auth', null))),
      ) as unknown as typeof fetch,
      rpcUrl: RPC,
      cache,
    })
    await active(PYUSD)
    const ttl = (mint: string) => (cache.get(mint) as { expiresAt: number }).expiresAt - Date.now()
    expect(ttl('NOS'.padEnd(32, '1'))).toBeGreaterThan(23 * 3_600_000)
    expect(ttl(PYUSD)).toBeLessThanOrEqual(10 * 60_000)
  })

  it('fills only missing fields and never overrides CoinGecko', async () => {
    const read = vi.fn(async () => ({ mintAuthority: true, freezeAuthority: true }))
    const partly = await withChainAuthorities({ ...unknownInfo, mint_authority: 'no' }, read)
    expect(partly).toMatchObject({ mint_authority: 'no', freeze_authority: 'yes' })
    const complete = { ...unknownInfo, mint_authority: 'no', freeze_authority: 'no' }
    expect(await withChainAuthorities(complete, read)).toBe(complete)
  })

  it('turns an unknown-authority token into a judged one in the full report (calibration: PYUSD, NOS)', async () => {
    const coingecko = createCoinGeckoClient({
      apiKey: 'k',
      plan: 'demo',
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/info')) return new Response(JSON.stringify({ data: { attributes: unknownInfo } }))
        return new Response(JSON.stringify(bonkPools))
      }) as unknown as typeof fetch,
    })
    const read = vi.fn(async () => ({ mintAuthority: false, freezeAuthority: false }))
    const response = await handleToken(
      withMintAuthorityFallback(coingecko, read),
      unknownInfo.address,
      new Date('2026-12-09T20:00:00Z'),
    )
    const report = ((await response.json()) as { data: { signals: { id: string; status: string }[] } }).data
    expect(report.signals.find((s) => s.id === 'mint_authority')?.status).toBe('good')
    expect(report.signals.find((s) => s.id === 'freeze_authority')?.status).toBe('good')
  })
})
