import { describe, expect, it } from 'vitest'

import { buildHeadline, HEADLINE_MAX } from '../src/risk/headline'
import { buildReport } from '../src/risk/score'
import type { PoolAttributes, Signal, SignalId, TokenInfoAttributes } from '../src/risk/types'
import bonkInfo from './fixtures/bonk-info.json'
import bonkPools from './fixtures/bonk-pools.json'
import freshInfo from './fixtures/fresh-info.json'

const NOW = new Date('2026-12-09T20:00:00Z')
const bonk = bonkInfo.data.attributes as TokenInfoAttributes
const pools = bonkPools.data.map((p) => p.attributes) as PoolAttributes[]

const IDS: SignalId[] = [
  'honeypot',
  'liquidity',
  'mint_authority',
  'freeze_authority',
  'top_holders',
  'developer_holding',
  'pool_age',
  'price_crash',
  'gt_score',
  'coingecko_listed',
  'socials',
]
// The longest values each signal can produce.
const LONGEST_VALUE: Record<SignalId, string> = {
  honeypot: 'Honeypot',
  liquidity: '$9,999,999,999',
  mint_authority: 'Active',
  freeze_authority: 'Active',
  top_holders: '100%',
  developer_holding: '100%',
  pool_age: 'less than 1 hour',
  price_crash: '-100%',
  gt_score: '100/100',
  coingecko_listed: 'No',
  socials: 'None',
}

const make = (id: SignalId, status: 'bad' | 'warn', critical = true): Signal => ({
  id,
  label: id,
  status,
  value: LONGEST_VALUE[id],
  detail: '',
  critical,
  weight: 1,
})

const input = (signals: Signal[]) => ({
  risk: 'high' as const,
  signals,
  impersonates: null,
  unverifiedOriginal: false,
  enoughData: true,
})

describe('buildHeadline (API request H)', () => {
  it(`stays within ${HEADLINE_MAX} characters for every pair of reasons, red or yellow`, () => {
    for (const a of IDS) {
      for (const b of IDS) {
        for (const statusA of ['bad', 'warn'] as const) {
          for (const statusB of ['bad', 'warn'] as const) {
            const headline = buildHeadline(input([make(a, statusA), make(b, statusB, false)]))
            expect(headline.length, headline).toBeLessThanOrEqual(HEADLINE_MAX)
            expect(headline.toLowerCase()).not.toMatch(/\bsafe\b/)
          }
        }
      }
    }
  })

  it('names the two most important reasons with numbers', () => {
    const headline = buildHeadline(
      input([
        { ...make('top_holders', 'bad', false), value: '78%' },
        { ...make('mint_authority', 'bad'), value: 'Active' },
        { ...make('gt_score', 'warn'), value: '49/100' },
      ]),
    )
    expect(headline).toBe('The creator can still print more, and 10 wallets own 78%.')
  })

  it('credits the trust score to CoinGecko in plain words, not "trust score is 23/100" (request L)', () => {
    const low = { ...make('gt_score', 'bad'), value: '23/100' }
    const liquidity = { ...make('liquidity', 'bad', false), value: '$3,000' }
    expect(buildHeadline(input([low]))).toBe('CoinGecko rates it only 23 of 100.')
    expect(buildHeadline(input([liquidity, low]))).toBe(
      'CoinGecko rates it only 23 of 100, and only $3.0k in its pools.',
    )
    expect(buildHeadline(input([{ ...make('gt_score', 'warn'), value: '49/100' }]))).toBe(
      'CoinGecko rates it 49 of 100.',
    )
  })

  it('uses compact money values', () => {
    expect(buildHeadline(input([{ ...make('liquidity', 'bad'), value: '$2,725' }]))).toBe('Only $2.7k in its pools.')
  })

  it('says it plainly for copycats, low risk, unverified originals and missing data', () => {
    const copy = { address: 'x', name: 'Bonk', symbol: 'BONK', imageUrl: null }
    expect(buildHeadline({ ...input([]), impersonates: copy })).toBe('Not the real Bonk: a copycat token.')
    expect(buildHeadline({ ...input([]), risk: 'low' })).toBe('No red flags in the onchain data.')
    expect(buildHeadline({ ...input([]), risk: 'medium', unverifiedOriginal: true })).toBe(
      'No red flags, but not verified as the original.',
    )
    expect(buildHeadline({ ...input([]), risk: 'medium', enoughData: false })).toBe(
      'Not enough data yet to judge this token.',
    )
  })

  it('cuts an over-long copycat name instead of breaking the limit', () => {
    const copy = { address: 'x', name: 'A'.repeat(200), symbol: null, imageUrl: null }
    expect(buildHeadline({ ...input([]), impersonates: copy }).length).toBeLessThanOrEqual(HEADLINE_MAX)
  })

  it('is part of every report and agrees with the verdict', () => {
    const low = buildReport(bonk, pools, NOW)
    expect(low.headline).toBe('No red flags in the onchain data.')
    const fresh = buildReport(freshInfo.data.attributes as TokenInfoAttributes, [], NOW)
    expect(fresh.risk).toBe('high')
    expect(fresh.headline).toMatch(/no trading pool/)
    expect(fresh.headline.length).toBeLessThanOrEqual(HEADLINE_MAX)
  })
})
