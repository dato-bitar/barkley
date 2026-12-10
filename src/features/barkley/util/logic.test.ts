import { describe, expect, it } from 'vitest'

import type { Bark, SearchHit } from '@/features/barkley/data-access/barkley-api'
import { capMints, filterBarksByPrefs } from '@/features/barkley/util/barks-logic'
import { markCopycats } from '@/features/barkley/util/mark-copycats'
import { parseTokenInput } from '@/features/barkley/util/parse-token-input'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const COPY = '7kTVWVDiyrQx9U1Ce3pRSU4z1PkSGUAwgZZBuDr7pump'

function hit(address: string, name: string, symbol: string, listed: boolean): SearchHit {
  return {
    address,
    imageUrl: null,
    liquidityUsd: 1,
    listedOnCoinGecko: listed,
    name,
    poolName: `${symbol} / SOL`,
    symbol,
    volume24hUsd: 1,
  }
}

describe('markCopycats', () => {
  it('marks an unlisted token that carries a listed token’s name or symbol', () => {
    const marked = markCopycats([
      hit(BONK, 'Bonk', 'Bonk', true),
      hit(COPY, 'BONK', 'BONK2', false),
      hit('x', 'Other', 'OTH', false),
    ])
    expect(marked.map((h) => h.possibleCopycat)).toEqual([false, true, false])
  })
  it('marks nothing without a listed original', () => {
    expect(markCopycats([hit(COPY, 'Bonk', 'Bonk', false)])[0].possibleCopycat).toBe(false)
  })
})

describe('capMints', () => {
  it('keeps wallet holdings first and removes duplicates', () => {
    const result = capMints(['a', 'b', 'a'], ['b', 'c', 'd'], 3)
    expect(result.mints).toEqual(['a', 'b', 'c'])
    expect(result.holdings).toEqual(['a', 'b'])
  })
})

describe('filterBarksByPrefs', () => {
  const bark = (kind: Bark['kind']) =>
    ({ body: '', createdAt: '', id: kind, kind, mint: 'm', title: '', url: '' }) as Bark
  it('drops kinds the user switched off', () => {
    const kept = filterBarksByPrefs([bark('new_token'), bark('rug_alert'), bark('verdict_change')], {
      clipboardCheck: true,
      newTokens: false,
      rugAlerts: true,
      verdictChanges: true,
    })
    expect(kept.map((b) => b.kind)).toEqual(['rug_alert', 'verdict_change'])
  })
})

describe('parseTokenInput', () => {
  it('reads a bare address and links from common sites', () => {
    expect(parseTokenInput(BONK)).toBe(BONK)
    expect(parseTokenInput(`https://pump.fun/coin/${COPY}`)).toBe(COPY)
    expect(parseTokenInput(`https://jup.ag/swap/SOL-${BONK}`)).toBe(BONK)
    expect(parseTokenInput('bonk')).toBeNull()
  })
})
