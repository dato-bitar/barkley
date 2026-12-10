import { describe, expect, it } from 'vitest'

import type { BatchItem, RiskLevel, RiskReport, Signal, SignalStatus } from '@/features/barkley/data-access/barkley-api'
import type { Holding } from '@/features/barkley/data-access/use-wallet-holdings'
import {
  checkedCount,
  heldValueUsd,
  itemsAtVerdict,
  rowSubtitle,
  sortByVerdict,
  tokenCount,
  tokenValueUsd,
  topSignalLabel,
  verdictCaption,
  verdictCounts,
  verdictHeadline,
  walletVoice,
  worstVerdict,
} from '@/features/barkley/util/wallet-summary'

function signal(status: SignalStatus, label: string, critical = false): Signal {
  return { critical, detail: '', id: 'liquidity', label, status, value: null, weight: 1 }
}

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
    expect(tokenCount(counts)).toBe(4)
  })
  it('counts nothing for an empty wallet', () => {
    expect(verdictCounts([])).toEqual({ high: 0, low: 0, medium: 0, unknown: 0 })
  })
})

describe('worstVerdict', () => {
  it('lets one High risk token decide the wallet', () => {
    expect(worstVerdict([item('a', 'low'), item('b', 'high'), item('c', 'medium')])).toBe('high')
  })
  it('falls back to Medium, then Low', () => {
    expect(worstVerdict([item('a', 'low'), item('b', 'medium')])).toBe('medium')
    expect(worstVerdict([item('a', 'low'), item('b', 'low')])).toBe('low')
  })
  it('never calls a wallet without any report "low"', () => {
    expect(worstVerdict([item('a', null), item('b', null)])).toBe('unknown')
    expect(worstVerdict([])).toBe('unknown')
  })
})

describe('checkedCount', () => {
  it('counts only the reports that came back', () => {
    expect(checkedCount([item('a', 'high'), item('b', null), item('c', 'low')])).toBe(2)
  })
})

describe('heldValueUsd', () => {
  const holdings: Holding[] = [
    { amount: 2, mint: 'a' },
    { amount: 10, mint: 'b' },
    { amount: 5, mint: 'c' },
  ]
  it('adds balance times price for every token with a price', () => {
    const items = [
      item('a', 'low', { market: { ...report('low').market, priceUsd: 1.5 } }),
      item('b', 'high', { market: { ...report('high').market, priceUsd: 0.25 } }),
      item('c', null),
    ]
    expect(heldValueUsd(holdings, items)).toBeCloseTo(5.5)
  })
  it('returns null instead of $0.00 when no price is known', () => {
    expect(heldValueUsd(holdings, [item('a', 'low'), item('c', null)])).toBeNull()
    expect(heldValueUsd([], [])).toBeNull()
  })
  it('ignores a balance that is not a finite number', () => {
    const items = [item('a', 'low', { market: { ...report('low').market, priceUsd: 2 } })]
    expect(heldValueUsd([{ amount: Number.NaN, mint: 'a' }], items)).toBeNull()
  })
})

describe('tokenValueUsd', () => {
  it('multiplies the balance by the price', () => {
    expect(tokenValueUsd(4, report('low', { market: { ...report('low').market, priceUsd: 2.5 } }))).toBe(10)
  })
  it('answers null when either side is missing', () => {
    expect(tokenValueUsd(undefined, report('low', { market: { ...report('low').market, priceUsd: 2 } }))).toBeNull()
    expect(tokenValueUsd(4, report('low'))).toBeNull()
    expect(tokenValueUsd(4, null)).toBeNull()
  })
})

describe('sortByVerdict', () => {
  it('puts the worst first and leaves the input untouched', () => {
    const items = [item('c', null), item('b', 'low'), item('a', 'high'), item('d', 'medium')]
    expect(sortByVerdict(items).map((i) => i.mint)).toEqual(['a', 'd', 'b', 'c'])
    expect(items[0].mint).toBe('c')
  })
  it('groups the tokens of one level', () => {
    const items = [item('a', 'high'), item('b', 'low'), item('c', null)]
    expect(itemsAtVerdict(items, 'unknown').map((i) => i.mint)).toEqual(['c'])
    expect(itemsAtVerdict(items, 'medium')).toEqual([])
  })
})

describe('topSignalLabel', () => {
  it('prefers a critical red flag, then any red flag, then a warning', () => {
    const signals = [signal('warn', 'Young pool'), signal('bad', 'Low liquidity'), signal('bad', 'Honeypot', true)]
    expect(topSignalLabel(report('high', { signals }))).toBe('Honeypot')
    expect(topSignalLabel(report('high', { signals: signals.slice(0, 2) }))).toBe('Low liquidity')
    expect(topSignalLabel(report('medium', { signals: signals.slice(0, 1) }))).toBe('Young pool')
  })
  it('says nothing when every signal is fine', () => {
    expect(topSignalLabel(report('low', { signals: [signal('good', 'Liquidity')] }))).toBeNull()
  })
})

describe('rowSubtitle', () => {
  it('names the worst signal, the clean bill of health, or the missing data', () => {
    expect(rowSubtitle(item('a', 'high', { signals: [signal('bad', 'Mint authority')] }))).toBe('Mint authority')
    expect(rowSubtitle(item('b', 'low'))).toBe('No red flags')
    expect(rowSubtitle(item('c', null))).toBe('No data')
  })
})

describe('walletVoice and the captions', () => {
  it('counts the bad ones out loud', () => {
    const counts = verdictCounts([item('a', 'high'), item('b', 'high'), item('c', 'low')])
    expect(walletVoice('high', counts)).toBe('Grrr. 2 of them smell bad.')
    expect(verdictHeadline('high', counts)).toBe('2 of 3')
    expect(verdictCaption('high')).toBe('tokens are High risk')
  })
  it('stays quiet about numbers when nothing is wrong', () => {
    const counts = verdictCounts([item('a', 'low')])
    expect(walletVoice('medium', counts)).toBe('Hmm. Some of them smell a bit funny.')
    expect(walletVoice('low', counts)).toBe('Woof. Nothing smells off.')
    expect(verdictCaption('low')).toBe('No red flags')
  })
  it('leaves the line to the theme when there is no verdict at all', () => {
    expect(walletVoice('unknown', verdictCounts([item('a', null)]))).toBeNull()
    expect(verdictHeadline('unknown', verdictCounts([item('a', null)]))).toBe('1 of 1')
  })
})
