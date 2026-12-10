import { describe, expect, it, vi } from 'vitest'

import { computeBarks, handleBarks, type Observation, parseBarksBody, type Snapshot } from '../src/barks'
import { CALM_CHECKS_TO_RESET, type SnapshotEntry } from '../src/barks-rules'
import { createCoinGeckoClient } from '../src/coingecko/client'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'

const NOW = new Date('2026-12-09T20:00:00Z')
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const OTHER = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9'
const OTHER_POOL = 'So11111111111111111111111111111111111111112'

const seen = (
  risk: Observation['risk'],
  liquidityUsd: number | null,
  poolAddress: string | null = POOL,
): Observation => ({
  risk,
  liquidityUsd,
  poolAddress,
  symbol: 'BONK',
})

const entry = (
  risk: Observation['risk'],
  liquidityUsd: number | null,
  extra: Partial<SnapshotEntry> = {},
): SnapshotEntry => ({
  ...seen(risk, liquidityUsd),
  alertedRisk: risk,
  calmChecks: 0,
  poolsLiquidityUsd: null,
  rugSuspect: false,
  ...extra,
})

const kinds = (previous: Snapshot | null, now: Observation, wallet = false) =>
  computeBarks(previous, { [BONK]: now }, new Set(wallet ? [BONK] : []), NOW).barks.map((b) => b.kind)

/** A rug is only reported once the next check confirms it: barks of the first and of the second check. */
const twoChecks = (previous: Snapshot, now: Observation, later: Observation = now) => {
  const first = computeBarks(previous, { [BONK]: now }, new Set(), NOW)
  return [first.barks.map((b) => b.kind), kinds(first.snapshot, later)]
}

describe('computeBarks', () => {
  it('stays quiet on the very first check (baseline)', () => {
    expect(kinds(null, seen('high', 10), true)).toEqual([])
  })

  it('barks when a risky token lands in the wallet', () => {
    const { barks } = computeBarks({}, { [BONK]: seen('high', 500) }, new Set([BONK]), NOW)
    expect(barks.map((b) => b.kind)).toEqual(['new_token'])
    expect(barks[0]).toMatchObject({ url: `barkley://token/${BONK}` })
  })

  it('does not bark for a new low-risk token or a watchlist-only token', () => {
    expect(kinds({}, seen('low', 500), true)).toEqual([])
    expect(kinds({}, seen('high', 500), false)).toEqual([])
  })

  it('does not call a token "new" when it only had a placeholder from a failed check (review fix)', () => {
    const placeholder = { [BONK]: { ...entry('low', null), risk: null, alertedRisk: null } }
    expect(kinds(placeholder, seen('high', 500), true)).toEqual([])
  })

  it('barks when the verdict gets worse', () => {
    expect(kinds({ [BONK]: entry('low', 500_000) }, seen('high', 500_000))).toEqual(['verdict_change'])
  })

  it('does not spam when a verdict flaps between medium and high (review fix)', () => {
    let previous: Snapshot = { [BONK]: entry('medium', 50_000) }
    const allBarks: string[] = []
    for (const risk of ['high', 'medium', 'high', 'medium', 'high'] as const) {
      const result = computeBarks(previous, { [BONK]: seen(risk, 50_000) }, new Set(), NOW)
      allBarks.push(...result.barks.map((b) => b.kind))
      previous = result.snapshot
    }
    expect(allBarks).toEqual(['verdict_change'])
  })

  it(`only says "better" after ${CALM_CHECKS_TO_RESET} calm checks, and then once`, () => {
    let previous: Snapshot = { [BONK]: entry('high', 50_000) }
    const allBarks: string[] = []
    for (let i = 0; i < CALM_CHECKS_TO_RESET + 2; i++) {
      const result = computeBarks(previous, { [BONK]: seen('low', 50_000) }, new Set(), NOW)
      allBarks.push(...result.barks.map((b) => b.title))
      previous = result.snapshot
    }
    expect(allBarks).toEqual(['BONK looks better now'])
  })

  it('does not bark "worse" when the new verdict only lacks data (final review: RPC budget used up)', () => {
    const unsure = { ...seen('medium', 500_000), confident: false }
    expect(kinds({ [BONK]: entry('low', 500_000) }, unsure)).toEqual([])
    // A later check with enough data that really is worse still barks.
    expect(kinds({ [BONK]: entry('low', 500_000) }, { ...seen('medium', 500_000), confident: true })).toEqual([
      'verdict_change',
    ])
  })

  it('keeps the snapshot to its documented fields', () => {
    const { snapshot } = computeBarks({}, { [BONK]: { ...seen('low', 1), confident: true } }, new Set(), NOW)
    expect(Object.keys(snapshot[BONK] ?? {}).sort()).toEqual(
      [
        'alertedRisk',
        'calmChecks',
        'liquidityUsd',
        'poolAddress',
        'poolsLiquidityUsd',
        'risk',
        'rugSuspect',
        'symbol',
      ].sort(),
    )
  })

  it('still barks when the drained pool stops being the main pool (final review: missed rug)', () => {
    const before = entry('medium', 100_000, { poolsLiquidityUsd: 140_000 })
    const now = { ...seen('medium', 40_000, OTHER_POOL), previousPoolLiquidityUsd: 30_000, poolsLiquidityUsd: 70_000 }
    expect(twoChecks({ [BONK]: before }, now)).toEqual([[], ['rug_alert']])
  })

  it('does not cry rug when a migrated pool shows up one check late (second review: indexing delay)', () => {
    const before = entry('medium', 30_000, { poolsLiquidityUsd: 30_000 })
    const drainedOnly = { ...seen('medium', 0), poolsLiquidityUsd: 0 }
    const newPoolListed = {
      ...seen('medium', 29_000, OTHER_POOL),
      previousPoolLiquidityUsd: 0,
      poolsLiquidityUsd: 29_000,
    }
    expect(twoChecks({ [BONK]: before }, drainedOnly, newPoolListed)).toEqual([[], []])
  })

  it('stays quiet when the money only moved to a new pool (pump.fun → Raydium migration)', () => {
    const before = entry('medium', 100_000, { poolsLiquidityUsd: 100_000 })
    const now = { ...seen('medium', 98_000, OTHER_POOL), previousPoolLiquidityUsd: 0, poolsLiquidityUsd: 98_000 }
    expect(kinds({ [BONK]: before }, now)).toEqual([])
  })

  it('raises a rug alert when the same pool loses half its liquidity, and only then', () => {
    expect(twoChecks({ [BONK]: entry('medium', 100_000) }, seen('medium', 40_000))).toEqual([[], ['rug_alert']])
    expect(twoChecks({ [BONK]: entry('medium', 100_000) }, seen('medium', 60_000))).toEqual([[], []])
  })

  it('sends one alert per event: no extra verdict bark next to a rug (review fix)', () => {
    // The worse verdict waits for the confirmation too, then the rug alert alone explains it.
    expect(twoChecks({ [BONK]: entry('low', 100_000) }, seen('high', 10_000))).toEqual([[], ['rug_alert']])
  })

  it('does not fake a rug when the main pool switches (review fix)', () => {
    expect(kinds({ [BONK]: entry('medium', 100_000) }, seen('medium', 5_000, OTHER_POOL))).toEqual([])
  })

  it('treats missing pool data as unknown, keeps the old pool and does not bark (review fix)', () => {
    const previous: Snapshot = { [BONK]: entry('medium', 100_000) }
    const result = computeBarks(previous, { [BONK]: seen('medium', null, null) }, new Set(), NOW)
    expect(result.barks).toEqual([])
    expect(result.snapshot[BONK]).toMatchObject({ liquidityUsd: 100_000, poolAddress: POOL })
  })

  it('ignores liquidity drops of tiny pools (noise)', () => {
    expect(kinds({ [BONK]: entry('high', 500) }, seen('high', 100))).toEqual([])
  })

  it('gives the same bark the same id when a request is retried (review fix)', () => {
    const previous: Snapshot = { [BONK]: entry('low', 100_000) }
    const first = computeBarks(previous, { [BONK]: seen('medium', 100_000) }, new Set(), NOW).barks
    const retry = computeBarks(
      previous,
      { [BONK]: seen('medium', 100_000) },
      new Set(),
      new Date(NOW.getTime() + 5000),
    ).barks
    expect(retry[0]?.id).toBe(first[0]?.id)
  })
})

describe('parseBarksBody', () => {
  it('rejects negative amounts and a non-boolean rug flag in the snapshot (second review)', () => {
    for (const bad of [{ poolsLiquidityUsd: -1 }, { liquidityUsd: -5 }, { rugSuspect: 'yes' }]) {
      const previous = { [BONK]: { ...entry('low', 100), ...bad } }
      expect(typeof parseBarksBody({ mints: [BONK], previous }, 8)).toBe('string')
    }
  })

  it('accepts a valid body, including old snapshot entries without the newer fields', () => {
    const old = { risk: 'low', liquidityUsd: 1, symbol: 'BONK' }
    const parsed = parseBarksBody({ mints: [BONK], holdings: [BONK], previous: { [BONK]: old } }, 8)
    expect(typeof parsed).not.toBe('string')
    if (typeof parsed !== 'string') expect(parsed.previous?.[BONK]).toMatchObject({ alertedRisk: 'low', calmChecks: 0 })
  })

  it.each([
    [null, /mints/],
    [{ mints: [] }, /mints/],
    [{ mints: ['nope'] }, /valid Solana/],
    [{ mints: [BONK], holdings: [OTHER] }, /holdings/],
    [{ mints: [BONK], previous: { [BONK]: { risk: 'evil', liquidityUsd: 1 } } }, /previous/],
    [{ mints: [BONK], previous: { [BONK]: { risk: 'low', liquidityUsd: 1, poolAddress: 'x' } } }, /previous/],
    [{ mints: [BONK], previous: { [BONK]: { risk: 'low', liquidityUsd: 1, calmChecks: -1 } } }, /previous/],
    // Real attacks arrive as JSON, where "__proto__" is an ordinary own key (a JS literal would not create it).
    [JSON.parse(`{"mints":["${BONK}"],"previous":{"__proto__":{"risk":"low","liquidityUsd":1}}}`), /previous/],
    [{ mints: [BONK, OTHER] }, /At most 1/],
  ])('rejects %j', (body, message) => {
    expect(parseBarksBody(body, 1)).toMatch(message)
  })
})

describe('handleBarks', () => {
  const route = (url: string) => {
    if (url.includes(`/tokens/${BONK}/info`)) return new Response(JSON.stringify(bonkInfo))
    if (url.includes(`/tokens/${BONK}/pools`)) return new Response(JSON.stringify(bonkPools))
    return new Response('{}', { status: 500 })
  }
  const client = () =>
    createCoinGeckoClient({
      apiKey: 'k',
      plan: 'demo',
      fetch: vi.fn(async (input: RequestInfo | URL) => route(String(input))) as unknown as typeof fetch,
    })
  type Body = { data: { snapshot: Snapshot; barks: { kind: string }[]; failed: string[]; checkedAt: string } }

  it('returns the new snapshot and the barks', async () => {
    const previous = { [BONK]: { ...entry('high', 187_000), poolAddress: null } }
    const response = await handleBarks(client(), { mints: [BONK, OTHER], holdings: [BONK], previous }, NOW, 8)
    const body = (await response.json()) as Body
    expect(response.status).toBe(200)
    expect(body.data.snapshot[BONK]?.risk).toBe('low')
    expect(body.data.failed).toEqual([OTHER])
    expect(body.data.checkedAt).toBe(NOW.toISOString())
  })

  it('gives a token that failed on the first run a placeholder, so it is never called "new" later (review fix)', async () => {
    const response = await handleBarks(client(), { mints: [OTHER], holdings: [OTHER], previous: null }, NOW, 8)
    const snapshot = ((await response.json()) as Body).data.snapshot
    expect(snapshot[OTHER]).toMatchObject({ risk: null })
  })

  it('keeps the old entry of a failed token and drops tokens no longer checked', async () => {
    const previous: Snapshot = { [OTHER]: entry('medium', 5_000), [BONK]: entry('low', 187_092) }
    const response = await handleBarks(client(), { mints: [BONK, OTHER], previous }, NOW, 8)
    const snapshot = ((await response.json()) as Body).data.snapshot
    expect(snapshot[OTHER]).toEqual(previous[OTHER])

    const later = await handleBarks(client(), { mints: [BONK], previous: snapshot }, NOW, 8)
    expect(Object.keys(((await later.json()) as Body).data.snapshot)).toEqual([BONK])
  })

  it('stores the main pool reserve, not the multi-pool sum (review fix: quiet second pool looked like a rug)', async () => {
    const response = await handleBarks(client(), { mints: [BONK], previous: null }, NOW, 8)
    const entry = ((await response.json()) as Body).data.snapshot[BONK]
    const main = bonkPools.data.find((p) => p.attributes.address === entry?.poolAddress)
    expect(entry?.liquidityUsd).toBe(Number(main?.attributes.reserve_in_usd))
  })

  it('follows the previous main pool after a switch and spots its drain (final review)', async () => {
    const drained = 'AtcGozT6i1GR3wJAjVwRwmt7qbHqZrBUqKs2DcMAKoVe' // $30.7k today
    const before = entry('medium', 200_000, { poolAddress: drained, poolsLiquidityUsd: 600_000 })
    const first = (await (
      await handleBarks(client(), { mints: [BONK], previous: { [BONK]: before } }, NOW, 8)
    ).json()) as Body
    expect(first.data.barks).toEqual([])
    expect(first.data.snapshot[BONK]).toMatchObject({ rugSuspect: true, poolAddress: drained, liquidityUsd: 200_000 })
    const second = (await (
      await handleBarks(client(), { mints: [BONK], previous: first.data.snapshot }, NOW, 8)
    ).json()) as Body
    expect(second.data.barks.map((b) => b.kind)).toEqual(['rug_alert'])
    expect(second.data.snapshot[BONK]?.poolsLiquidityUsd).toBeCloseTo(400_735, 0)
  })

  it('validates the body', async () => {
    expect((await handleBarks(client(), { mints: 'x' }, NOW, 8)).status).toBe(400)
  })
})
