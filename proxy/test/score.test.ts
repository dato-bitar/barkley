import { describe, expect, it } from 'vitest'

import { buildReport } from '../src/risk/score'
import type { PoolAttributes, TokenInfoAttributes } from '../src/risk/types'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'
import freshInfo from './fixtures/fresh-info.json'

const NOW = new Date('2026-12-09T20:00:00Z')

const bonk = bonkInfo.data.attributes as TokenInfoAttributes
// Like the client: the pool's sides come from its relationships, not from the attributes.
const side = (id: string | undefined) => id?.replace(/^solana_/, '') ?? null
const bonkPoolList = bonkPools.data.map((p) => ({
  ...p.attributes,
  base_token_address: side(p.relationships?.base_token?.data?.id),
  quote_token_address: side(p.relationships?.quote_token?.data?.id),
})) as PoolAttributes[]
const [firstBonkPool] = bonkPoolList
if (!firstBonkPool) throw new Error('bonk-pools.json fixture has no pools')
const basePool: PoolAttributes = firstBonkPool

function token(overrides: Partial<TokenInfoAttributes> = {}): TokenInfoAttributes {
  return { ...bonk, ...overrides }
}

function pool(overrides: Partial<PoolAttributes> = {}): PoolAttributes {
  return { ...basePool, ...overrides }
}

function signal(report: ReturnType<typeof buildReport>, id: string) {
  const found = report.signals.find((s) => s.id === id)
  if (!found) throw new Error(`signal ${id} missing`)
  return found
}

describe('buildReport — real fixtures', () => {
  it('rates an established token (BONK) as low risk', () => {
    const report = buildReport(bonk, bonkPoolList, NOW)
    expect(report.risk).toBe('low')
    expect(report.score).toBeGreaterThanOrEqual(70)
    expect(report.attribution).toBe('Data by CoinGecko API')
    expect(report.sources.geckoterminal).toContain(bonk.address)
    expect(report.sources.coingecko).toBe('https://www.coingecko.com/en/coins/bonk')
  })

  it('rates a fresh token with no trading pool as high risk', () => {
    const fresh = freshInfo.data.attributes as TokenInfoAttributes
    const report = buildReport(fresh, [], NOW)
    expect(report.risk).toBe('high')
    expect(signal(report, 'liquidity').status).toBe('bad')
    expect(signal(report, 'top_holders').status).toBe('unknown')
    expect(report.market.priceUsd).toBeNull()
  })

  it('uses the pool with the most real trading volume for market data', () => {
    const report = buildReport(bonk, bonkPoolList, NOW)
    const main = [...bonkPoolList].sort((a, b) => Number(b.volume_usd?.h24) - Number(a.volume_usd?.h24))[0]
    expect(report.market.topPoolAddress).toBe(main?.address)
  })
})

describe('liquidity from trusted pairs (calibration run 2, 09.12.2026)', () => {
  const SOL = 'So11111111111111111111111111111111111111112'
  const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
  const FAKE_QUOTE = 'GRAMfakeQuoteToken111111111111111111111111'
  const paired = (address: string, reserve: string, volume: string, base: string, quote: string) =>
    pool({
      address,
      reserve_in_usd: reserve,
      volume_usd: { h24: volume },
      base_token_address: base,
      quote_token_address: quote,
    })

  it('picks the main pool by credible money, not by trade count (SEND: a $15 pool showed -88.7 %)', () => {
    const tinyBusy = pool({
      ...paired('tiny', '15', '124', bonk.address, SOL),
      price_change_percentage: { h24: '-88.66' },
    })
    const real = pool({
      ...paired('real', '10304', '72', bonk.address, SOL),
      price_change_percentage: { h24: '-1.04' },
    })
    const report = buildReport(bonk, [tinyBusy, real], NOW)
    expect(report.market.topPoolAddress).toBe('real')
    expect(signal(report, 'price_crash').status).toBe('good')
  })

  it('never shows a dead SOL pool as the main pool when the token trades elsewhere (final review: LSTs)', () => {
    const JITO = 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn'
    const deadSol = paired('dead', '5000', '0', bonk.address, SOL)
    const busy = paired('busy', '3000000', '2000000', bonk.address, JITO)
    expect(buildReport(bonk, [deadSol, busy], NOW).market.topPoolAddress).toBe('busy')
  })

  it('picks the same main pool whatever order the API lists the pools in', () => {
    const a = paired('aaa', '1000', '10', bonk.address, SOL)
    const b = paired('bbb', '1000', '10', bonk.address, SOL)
    expect(buildReport(bonk, [a, b], NOW).market.topPoolAddress).toBe('aaa')
    expect(buildReport(bonk, [b, a], NOW).market.topPoolAddress).toBe('aaa')
  })

  it('prefers a pool against SOL/USDC/USDT over a pool against a made-up token, however big it looks', () => {
    const usdc = token({ address: USDC })
    const fake = paired('fake', '9788646768', '133243', FAKE_QUOTE, USDC)
    const real = paired('real', '14732452', '81094066', SOL, USDC)
    expect(buildReport(usdc, [fake, real], NOW).market.topPoolAddress).toBe('real')
  })

  it('keeps LIBRA red even when its dead pools trade a few dollars again (final calibration)', () => {
    const libra = token({
      gt_score: 43,
      holders: { count: 60_000, distribution_percentage: { top_10: '98.8' } },
      pool_created_at: undefined,
    } as Partial<TokenInfoAttributes>)
    const pools = [
      pool({ ...paired('live', '2619', '57', bonk.address, SOL), pool_created_at: '2025-02-14T00:00:00Z' }),
      pool({
        ...paired('stale-usdc', '20063902', '1000', bonk.address, USDC),
        pool_created_at: '2025-02-14T00:00:00Z',
      }),
      pool({ ...paired('stale-sol', '185005', '400', bonk.address, SOL), pool_created_at: '2025-02-14T00:00:00Z' }),
    ]
    const report = buildReport(libra, pools, NOW)
    expect(signal(report, 'top_holders').status).toBe('bad')
    expect(report.risk).toBe('high')
  })

  it('treats 90 %+ in ten wallets as a critical red flag, even for "verified" tokens (LIBRA is verified)', () => {
    const concentrated = token({ gt_verified: true, holders: { count: 50, distribution_percentage: { top_10: '95' } } })
    const report = buildReport(concentrated, bonkPoolList, NOW)
    expect(signal(report, 'top_holders')).toMatchObject({ status: 'bad', critical: true })
    expect(report.risk).toBe('high')
  })

  it('sums all pools against SOL/USDC/USDT instead of trusting one small busy pool (STEP: $17 vs $26k)', () => {
    const report = buildReport(
      bonk,
      [
        paired('deep', '24078', '76', bonk.address, USDC),
        paired('mid', '1881', '69', bonk.address, SOL),
        paired('tiny-busy', '17', '123', bonk.address, SOL),
      ],
      NOW,
    )
    expect(report.market.liquidityUsd).toBe(24_078 + 1_881 + 17)
    expect(signal(report, 'liquidity').status).toBe('warn')
  })

  it('ignores pools against made-up quote tokens, whose "liquidity" can be faked (USDC fake pools)', () => {
    const usdc = token({ address: USDC })
    const report = buildReport(
      usdc,
      [paired('fake', '9788646768', '133243', FAKE_QUOTE, USDC), paired('real', '14732452', '81094066', SOL, USDC)],
      NOW,
    )
    expect(report.market.liquidityUsd).toBe(14_732_452)
  })

  it('ignores dead pools without trading, whose stale reserves look huge (LIBRA after the rug: $20M, 0 volume)', () => {
    const report = buildReport(
      token({ holders: { count: 50_000, distribution_percentage: { top_10: '98.8' } } }),
      [
        paired('live', '2725', '190', bonk.address, SOL),
        paired('dead-usdc', '20063902', '0', bonk.address, USDC),
        paired('dead-sol', '185005', '0', bonk.address, SOL),
      ],
      NOW,
    )
    expect(report.market.liquidityUsd).toBe(2_725)
    expect(signal(report, 'liquidity').status).toBe('bad')
    // Not "established" any more, so 98.8 % in ten wallets stays a red flag.
    expect(signal(report, 'top_holders').status).toBe('bad')
    expect(report.risk).toBe('high')
  })

  it('falls back to the busiest pool when no pool is paired with SOL/USDC/USDT', () => {
    const report = buildReport(bonk, [paired('odd', '5000', '900', bonk.address, FAKE_QUOTE)], NOW)
    expect(report.market.liquidityUsd).toBe(5_000)
  })

  it('falls back to the busiest traded pool when the SOL/USDC pools are all dead (review fix: trades vs JUP)', () => {
    const report = buildReport(
      bonk,
      [
        paired('dead-sol', '90000', '0', bonk.address, SOL),
        paired('vs-jup', '40000', '7000', bonk.address, FAKE_QUOTE),
      ],
      NOW,
    )
    expect(report.market.liquidityUsd).toBe(40_000)
  })

  it('reports $0 when nothing traded at all in 24 h', () => {
    const report = buildReport(bonk, [paired('dead', '90000', '0', bonk.address, SOL)], NOW)
    expect(report.market.liquidityUsd).toBe(0)
    expect(signal(report, 'liquidity').status).toBe('bad')
  })

  it('caps a pool at 500x its daily volume, so a one-sided pool with $1 of wash trading cannot fake millions (review fix)', () => {
    const report = buildReport(bonk, [paired('fake-deep', '5000000', '1', bonk.address, USDC)], NOW)
    expect(report.market.liquidityUsd).toBe(500)
    expect(signal(report, 'liquidity').status).toBe('bad')
  })

  it('keeps the main pool reserve separately for change alerts (review fix: barks)', () => {
    const report = buildReport(
      bonk,
      [paired('main', '50000', '9000', bonk.address, SOL), paired('quiet', '50000', '0', bonk.address, USDC)],
      NOW,
    )
    expect(report.market.topPoolAddress).toBe('main')
    expect(report.market.topPoolLiquidityUsd).toBe(50_000)
  })
})

describe('calibration against live data (09.12.2026)', () => {
  it('ignores fake pools with huge reserves against made-up tokens (seen on USDC)', () => {
    const sides = (base: string, quote: string) => ({ base_token_address: base, quote_token_address: quote })
    const fake = pool({
      address: 'fake',
      reserve_in_usd: '9788646768',
      volume_usd: { h24: '133243' },
      ...sides('GRAMfakeQuoteToken111111111111111111111111', bonk.address),
    })
    const real = pool({
      address: 'real',
      reserve_in_usd: '14732452',
      volume_usd: { h24: '81094066' },
      ...sides(bonk.address, 'So11111111111111111111111111111111111111112'),
    })
    const report = buildReport(bonk, [fake, real], NOW)
    expect(report.market.topPoolAddress).toBe('real')
    expect(report.market.liquidityUsd).toBe(14_732_452)
  })

  it('rates a token younger than a day with a low trust score as HIGH risk (fresh pump.fun launches)', () => {
    const fresh = token({ gt_score: 20, holders: null, coingecko_coin_id: null })
    const report = buildReport(fresh, [pool({ pool_created_at: '2026-12-09T19:30:00Z', reserve_in_usd: null })], NOW)
    expect(report.risk).toBe('high')
  })

  it('rates any token with two or more red flags as HIGH risk', () => {
    const report = buildReport(
      token({ developer_holding_percentage: '40', holders: { count: 50, distribution_percentage: { top_10: '90' } } }),
      bonkPoolList,
      NOW,
    )
    expect(report.risk).toBe('high')
  })

  it('treats high holder concentration as a warning for established tokens (JUP, USDT: exchanges and treasuries)', () => {
    const established = token({ holders: { count: 900000, distribution_percentage: { top_10: '64.7' } } })
    const oldDeepPool = pool({ pool_created_at: '2024-01-01T00:00:00Z', reserve_in_usd: '1400000' })
    const report = buildReport(established, [oldDeepPool], NOW)
    expect(signal(report, 'top_holders').status).toBe('warn')
    expect(report.risk).toBe('low')
  })

  it('keeps high holder concentration a red flag for young tokens', () => {
    const young = token({ holders: { count: 300, distribution_percentage: { top_10: '64.7' } } })
    const report = buildReport(
      young,
      [pool({ pool_created_at: '2026-11-25T00:00:00Z', reserve_in_usd: '1400000' })],
      NOW,
    )
    expect(signal(report, 'top_holders').status).toBe('bad')
  })
})

describe('critical signals', () => {
  it('honeypot forces high risk', () => {
    const report = buildReport(token({ is_honeypot: 'yes' }), bonkPoolList, NOW)
    expect(signal(report, 'honeypot').status).toBe('bad')
    expect(report.risk).toBe('high')
  })

  it('active mint authority on an unverified token forces high risk', () => {
    const report = buildReport(
      token({ mint_authority: 'yes', gt_verified: false, coingecko_coin_id: null }),
      bonkPoolList,
      NOW,
    )
    expect(signal(report, 'mint_authority').status).toBe('bad')
    expect(report.risk).toBe('high')
  })

  it('active freeze authority on an unverified token forces high risk', () => {
    const report = buildReport(
      token({ freeze_authority: 'yes', gt_verified: false, coingecko_coin_id: null }),
      bonkPoolList,
      NOW,
    )
    expect(signal(report, 'freeze_authority').status).toBe('bad')
    expect(report.risk).toBe('high')
  })

  it('treats authorities on verified tokens (e.g. USDC) as a warning, not a red flag', () => {
    const report = buildReport(
      token({ mint_authority: 'yes', freeze_authority: 'yes', gt_verified: true }),
      bonkPoolList,
      NOW,
    )
    expect(signal(report, 'mint_authority').status).toBe('warn')
    expect(signal(report, 'freeze_authority').status).toBe('warn')
    expect(report.risk).not.toBe('high')
  })
})

describe('threshold signals', () => {
  it.each([
    ['250000', 'good'],
    ['50000', 'warn'],
    ['5000', 'bad'],
  ])('liquidity $%s → %s', (reserve, expected) => {
    const report = buildReport(bonk, [pool({ reserve_in_usd: reserve })], NOW)
    expect(signal(report, 'liquidity').status).toBe(expected)
  })

  it.each([
    ['20', 'good'],
    ['45', 'warn'],
    ['80', 'bad'],
  ])('top-10 holders %s%% → %s', (pct, expected) => {
    const report = buildReport(
      token({ coingecko_coin_id: null, holders: { count: 100, distribution_percentage: { top_10: pct } } }),
      bonkPoolList,
      NOW,
    )
    expect(signal(report, 'top_holders').status).toBe(expected)
  })

  it.each([
    ['2025-01-01T00:00:00Z', 'good'],
    ['2026-12-01T00:00:00Z', 'warn'],
    ['2026-12-09T12:00:00Z', 'bad'],
  ])('trading since %s → %s', (createdAt, expected) => {
    const report = buildReport(bonk, [pool({ pool_created_at: createdAt })], NOW)
    expect(signal(report, 'pool_age').status).toBe(expected)
  })

  it('uses the OLDEST pool to decide how long a token has traded', () => {
    const report = buildReport(
      bonk,
      [pool({ pool_created_at: '2026-12-09T12:00:00Z' }), pool({ pool_created_at: '2024-01-01T00:00:00Z' })],
      NOW,
    )
    expect(signal(report, 'pool_age').status).toBe('good')
    expect(report.market.tradingSince).toBe('2024-01-01T00:00:00Z')
  })

  it.each([
    ['-5', 'good'],
    ['-30', 'warn'],
    ['-70', 'bad'],
  ])('24h price change %s%% → %s', (change, expected) => {
    const report = buildReport(bonk, [pool({ price_change_percentage: { h24: change } })], NOW)
    expect(signal(report, 'price_crash').status).toBe(expected)
  })

  it.each([
    ['1', 'good'],
    ['10', 'warn'],
    ['35', 'bad'],
  ])('developer holds %s%% → %s', (pct, expected) => {
    const report = buildReport(token({ developer_holding_percentage: pct }), bonkPoolList, NOW)
    expect(signal(report, 'developer_holding').status).toBe(expected)
  })

  it('flags tokens without website or socials', () => {
    const report = buildReport(
      token({ websites: [], twitter_handle: null, telegram_handle: null, discord_url: null }),
      bonkPoolList,
      NOW,
    )
    expect(signal(report, 'socials').status).toBe('warn')
  })
})

describe('pool side (review fix)', () => {
  const SOL = 'So11111111111111111111111111111111111111112'

  it('ignores price change and market cap of pools where the token is the QUOTE side', () => {
    const quotePool = pool({
      base_token_address: SOL,
      token_price_usd: '1.0',
      price_change_percentage: { h24: '-60' },
      market_cap_usd: '99999999999',
    })
    const report = buildReport(bonk, [quotePool], NOW)
    expect(signal(report, 'price_crash').status).toBe('unknown')
    expect(report.market.marketCapUsd).toBeNull()
    expect(report.market.priceUsd).toBe(1)
  })

  it('uses a base-side pool for price change even if a quote-side pool is deeper', () => {
    const deepQuote = pool({
      base_token_address: SOL,
      quote_token_address: bonk.address,
      reserve_in_usd: '9000000',
      price_change_percentage: { h24: '-60' },
    })
    const baseSide = pool({
      base_token_address: bonk.address,
      reserve_in_usd: '200000',
      price_change_percentage: { h24: '-2' },
    })
    const report = buildReport(bonk, [deepQuote, baseSide], NOW)
    expect(signal(report, 'price_crash').status).toBe('good')
    expect(report.market.liquidityUsd).toBe(9_200_000) // both pools trade against SOL: summed
  })

  it('reports liquidity as unknown (not "no pool") when pools exist without reserve data', () => {
    const report = buildReport(bonk, [pool({ reserve_in_usd: null })], NOW)
    expect(signal(report, 'liquidity').status).toBe('unknown')
  })
})

describe('untrusted metadata in the report (security audit #5, #6)', () => {
  it('cleans scam-controlled names and symbols and drops foreign image hosts', () => {
    const report = buildReport(
      token({
        name: `Bo‮nk${'x'.repeat(200)}`,
        symbol: 'BONK​​BONKBONKBONKBONK',
        image_url: 'https://tracker.evil.example/pixel.png',
      }),
      bonkPoolList,
      NOW,
    )
    expect(report.name?.includes('‮')).toBe(false)
    expect(report.name?.length).toBeLessThanOrEqual(64)
    expect(report.symbol?.length).toBeLessThanOrEqual(16)
    expect(report.imageUrl).toBeNull()
  })

  it('keeps CoinGecko-hosted images', () => {
    expect(buildReport(bonk, bonkPoolList, NOW).imageUrl).toMatch(/^https:\/\/coin-images\.coingecko\.com\//)
  })
})

describe('report extras (API request C)', () => {
  it('adds buys, sells and holder count from the main pool and token info', () => {
    const report = buildReport(bonk, [pool({ transactions: { h24: { buys: 3547, sells: 4450 } } })], NOW)
    expect(report.market.buys24h).toBe(3547)
    expect(report.market.sells24h).toBe(4450)
    expect(report.market.holdersCount).toBe(bonk.holders?.count)
  })

  it('builds full links from handles', () => {
    const report = buildReport(
      token({
        websites: ['https://bonkcoin.com'],
        twitter_handle: 'bonk_inu',
        telegram_handle: 'bonkinu',
        discord_url: null,
      }),
      bonkPoolList,
      NOW,
    )
    expect(report.links).toEqual({
      website: 'https://bonkcoin.com/', // normalised form
      twitter: 'https://x.com/bonk_inu',
      telegram: 'https://t.me/bonkinu',
      discord: null,
    })
  })

  it.each([
    ['javascript:alert(1)', null],
    ['intent://evil#Intent;end', null],
    ['http://plain-http.example', null],
    ['https://user:pw@phish.example', null],
    ['https://bonkcoin.com', 'https://bonkcoin.com/'],
    [`https://x.com${String.fromCharCode(92)}@evil.example`, null], // backslash trick (security audit #4)
    ['https://bonk coin.com', null],
  ])('only keeps plain https websites: %s → %s (review fix)', (website, expected) => {
    expect(buildReport(token({ websites: [website] }), bonkPoolList, NOW).links.website).toBe(expected)
  })

  it('rejects social links that point to look-alike domains (review fix)', () => {
    const report = buildReport(
      token({
        twitter_handle: 'https://x.com.phish.example/bonk',
        telegram_handle: 'https://t.me/bonkinu',
        discord_url: 'https://discord-gift.example/abc',
      }),
      bonkPoolList,
      NOW,
    )
    expect(report.links.twitter).toBeNull()
    expect(report.links.telegram).toBe('https://t.me/bonkinu')
    expect(report.links.discord).toBeNull()
  })

  it('returns null market extras when there is no pool', () => {
    const report = buildReport(token({ holders: null }), [], NOW)
    expect(report.market.buys24h).toBeNull()
    expect(report.market.holdersCount).toBeNull()
  })
})

describe('impersonation (API request B)', () => {
  const real = { address: bonk.address, name: 'Bonk', symbol: 'Bonk', imageUrl: null }

  it('is null by default', () => {
    expect(buildReport(bonk, bonkPoolList, NOW).impersonates).toBeNull()
  })

  it('forces HIGH risk and explains it in the summary', () => {
    const copy = token({ address: 'BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY', coingecko_coin_id: null })
    const report = buildReport(copy, bonkPoolList, NOW, { impersonates: real })
    expect(report.impersonates).toEqual(real)
    expect(report.risk).toBe('high')
    expect(report.summary).toMatch(/not the real Bonk/i)
  })
})

describe('missing data (review fix)', () => {
  it('never says "low risk" when the safety data is missing', () => {
    const noSafetyData = token({
      is_honeypot: 'unknown',
      mint_authority: null,
      freeze_authority: null,
      holders: null,
      developer_holding_percentage: null,
      gt_score: null,
    })
    const report = buildReport(noSafetyData, bonkPoolList, NOW)
    // The known signals alone look fine, but the verdict is capped — and the score follows the verdict (request I).
    expect(report.risk).toBe('medium')
    expect(report.score).toBeLessThanOrEqual(74)
    expect(report.summary).toMatch(/Not enough data/)
  })
})

describe('score matches the verdict (API request I)', () => {
  it('caps the score at 44 when a critical red flag forces high risk (RUMORS: "High risk" next to 78)', () => {
    const crash = pool({ price_change_percentage: { h24: '-86' } })
    const report = buildReport(bonk, [crash], NOW)
    expect(report.risk).toBe('high')
    expect(report.score).toBeLessThanOrEqual(44)
  })

  it('caps the score at 74 when the verdict is medium', () => {
    const report = buildReport(token({ coingecko_coin_id: null, gt_verified: false }), bonkPoolList, NOW)
    expect(report.risk).toBe('medium') // unlisted + unchecked copycat status
    expect(report.score).toBeLessThanOrEqual(74)
  })

  it('leaves low-risk scores alone', () => {
    expect(buildReport(bonk, bonkPoolList, NOW).score).toBeGreaterThanOrEqual(75)
  })
})

describe('no "low risk" for young unlisted or many-warning tokens (API request J)', () => {
  const ago = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString()

  it('caps an unlisted token younger than 7 days at medium (RUMORS: 38 h old, -42 %, $14k)', () => {
    const rumors = token({ coingecko_coin_id: null, gt_verified: false })
    const report = buildReport(rumors, [pool({ pool_created_at: ago(38) })], NOW, { impersonationChecked: true })
    expect(report.risk).not.toBe('low')
  })

  it('explains a young, clean-looking unlisted token as young (copycat check done)', () => {
    const young = token({
      coingecko_coin_id: null,
      gt_verified: false,
      gt_score: 75,
      holders: { count: 5_000, distribution_percentage: { top_10: '20' } },
    })
    const report = buildReport(young, [pool({ pool_created_at: ago(24 * 3) })], NOW, { impersonationChecked: true })
    expect(report.risk).toBe('medium')
    expect(report.summary).toMatch(/young token/i)
  })

  it('puts the copycat hint first when the copycat check could not run (final review)', () => {
    const young = token({
      coingecko_coin_id: null,
      gt_verified: false,
      gt_score: 75,
      holders: { count: 5_000, distribution_percentage: { top_10: '20' } },
    })
    const report = buildReport(young, [pool({ pool_created_at: ago(24 * 3) })], NOW)
    expect(report.risk).toBe('medium')
    expect(report.summary).toMatch(/could not check that it is not a copy/)
    expect(report.score).toBeLessThanOrEqual(74)
  })

  it('allows low risk for an unlisted token once it has traded for more than 7 days', () => {
    const settled = token({
      coingecko_coin_id: null,
      gt_verified: false,
      gt_score: 75,
      holders: { count: 50_000, distribution_percentage: { top_10: '20' } },
    })
    const report = buildReport(settled, [pool({ pool_created_at: ago(24 * 30) })], NOW, { impersonationChecked: true })
    expect(report.risk).toBe('low')
  })

  it('caps a token with three or more warnings at medium', () => {
    const report = buildReport(
      token({ holders: { count: 900, distribution_percentage: { top_10: '50' } }, gt_score: 45 }),
      [pool({ reserve_in_usd: '50000', volume_usd: { h24: '20000' }, pool_created_at: ago(24 * 400) })],
      NOW,
    )
    expect(report.signals.filter((s) => s.status === 'warn').length).toBeGreaterThanOrEqual(3)
    expect(report.risk).toBe('medium')
  })

  it('does not count mint/freeze warnings of verified tokens: stablecoins like USDC stay low', () => {
    const usdcLike = token({ mint_authority: 'yes', freeze_authority: 'yes', gt_verified: true })
    const report = buildReport(usdcLike, bonkPoolList, NOW)
    expect(report.risk).toBe('low')
  })

  it('does not count mint/freeze warnings of established tokens either (final review: MSOL, RENDER, ATLAS)', () => {
    // mSOL: a staking program holds the mint authority by design; listed, old, deep pools.
    const msolLike = token({
      mint_authority: 'yes',
      gt_verified: false,
      holders: { count: 90_000, distribution_percentage: { top_10: '37' } },
      gt_score: 35,
    })
    const deepOldPool = pool({
      pool_created_at: ago(24 * 900),
      reserve_in_usd: '2000000',
      volume_usd: { h24: '400000' },
    })
    const report = buildReport(msolLike, [deepOldPool], NOW)
    expect(report.signals.filter((s) => s.status === 'warn').map((s) => s.id)).toContain('mint_authority')
    expect(report.risk).toBe('low')
  })
})

describe('score', () => {
  it('ignores unknown signals instead of punishing missing data', () => {
    const withData = buildReport(bonk, bonkPoolList, NOW)
    const withoutHolders = buildReport(token({ holders: null }), bonkPoolList, NOW)
    expect(signal(withoutHolders, 'top_holders').status).toBe('unknown')
    expect(Math.abs(withData.score - withoutHolders.score)).toBeLessThanOrEqual(10)
  })

  it('stays within 0–100', () => {
    const worst = buildReport(
      token({
        is_honeypot: 'yes',
        mint_authority: 'yes',
        freeze_authority: 'yes',
        gt_verified: false,
        gt_score: 1,
        coingecko_coin_id: null,
        websites: [],
        twitter_handle: null,
        telegram_handle: null,
        discord_url: null,
        developer_holding_percentage: '90',
        holders: { count: 3, distribution_percentage: { top_10: '99' } },
      }),
      [
        pool({
          reserve_in_usd: '10',
          pool_created_at: '2026-12-09T19:00:00Z',
          price_change_percentage: { h24: '-95' },
        }),
      ],
      NOW,
    )
    // Only the two soft "warn" signals (not listed, no socials) earn points.
    expect(worst.score).toBeLessThanOrEqual(10)
    expect(worst.score).toBeGreaterThanOrEqual(0)
    expect(worst.risk).toBe('high')
  })

  it('never uses the word "safe" in user-facing text', () => {
    const reports = [buildReport(bonk, bonkPoolList, NOW), buildReport(token({ is_honeypot: 'yes' }), [], NOW)]
    for (const report of reports) {
      const text = [report.summary, ...report.signals.map((s) => s.detail)].join(' ')
      expect(text.toLowerCase()).not.toMatch(/\bsafe\b/)
    }
  })
})

describe('signal wording for the "Why" block (request L)', () => {
  const gt = (score: string) => signal(buildReport(token({ gt_score: Number(score) }), bonkPoolList, NOW), 'gt_score')

  it('says "CoinGecko scores it N of 100" instead of jargon like "GT Score 23/100"', () => {
    expect(gt('23').detail).toBe('CoinGecko scores it only 23 of 100. Most quality checks fail.')
    expect(gt('45').detail).toBe('CoinGecko scores it 45 of 100. Some quality checks are weak.')
    expect(gt('82').detail).toMatch(/^CoinGecko scores it 82 of 100\. /)
    for (const s of ['23', '45', '82']) expect(gt(s).detail).not.toMatch(/GT Score|\/100/)
  })

  it('keeps every reason splittable by the app: no abbreviation with a period before a space', () => {
    // The app shows the text up to the first ". " as the finding and the rest as its meaning.
    const reports = [
      buildReport(bonk, bonkPoolList, NOW),
      buildReport(token({ gt_score: 12, mint_authority: 'yes', gt_verified: false, coingecko_coin_id: null }), [], NOW),
      buildReport(token({ holders: { count: 30, distribution_percentage: { top_10: '97.5' } } }), bonkPoolList, NOW),
    ]
    for (const report of reports) {
      for (const s of report.signals) expect(s.detail).not.toMatch(/\b(e\.g|i\.e|vs|etc|approx|incl)\.\s/i)
    }
  })
})
