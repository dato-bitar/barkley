import { describe, expect, it } from 'vitest'

import type { BatchItem, RiskLevel, RiskReport } from '@/features/barkley/data-access/barkley-api'
import { verdictCounts } from '@/features/barkley/util/wallet-summary'

function report(risk: RiskLevel, extra: Partial<RiskReport> = {}): RiskReport {
  return {
    address: 'mint',
    attribution: 'Data by CoinGecko API',
    generatedAt: '2026-12-10T10:00:00.000Z',
    headline: '',
    imageUrl: null,
    impersonates: null,
    impersonationChecked: false,
    links: { discord: null, telegram: null, twitter: null, website: null },
    market: {
      buys24h: null,
      holdersCount: null,
      liquidityUsd: null,
      marketCapUsd: null,
      priceChange24hPct: null,
      priceUsd: null,
      sells24h: null,
      topPoolAddress: null,
      topPoolLiquidityUsd: null,
      topPoolName: null,
      tradingSince: null,
      volume24hUsd: null,
    },
    name: null,
    risk,
    score: 50,
    signals: [],
    sources: { coingecko: null, geckoterminal: 'x' },
    summary: '',
    symbol: null,
    ...extra,
  }
}

function item(mint: string, risk: RiskLevel | null, extra: Partial<RiskReport> = {}): BatchItem {
  return { error: risk ? null : 'No CoinGecko data', mint, report: risk ? report(risk, extra) : null }
}

describe('verdictCounts', () => {
  it('counts every level and the tokens without a report', () => {
    const counts = verdictCounts([item('a', 'high'), item('b', 'low'), item('c', null), item('d', 'low')])
    expect(counts).toEqual({ high: 1, low: 2, medium: 0, unknown: 1 })
  })
  it('counts nothing for an empty wallet', () => {
    expect(verdictCounts([])).toEqual({ high: 0, low: 0, medium: 0, unknown: 0 })
  })
})
