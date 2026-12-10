import { describe, expect, it } from 'vitest'

import type { ChartRange, Signal } from '@/features/barkley/data-access/barkley-api'
import {
  changeOverPoints,
  evenLines,
  findingText,
  marketCapText,
  pointTimeText,
  priceMoveText,
  rangesWithData,
  signalFinding,
  sortedSignals,
} from '@/features/barkley/util/report-view'

const RANGES: readonly ChartRange[] = ['24h', '48h', '7d', '30d']

function signal(status: Signal['status'], detail: string): Signal {
  return {
    critical: false,
    detail,
    id: 'liquidity',
    label: 'Money in the trading pools',
    status,
    value: null,
    weight: 1,
  }
}

describe('findingText', () => {
  it('splits the server sentence into the fact and what it means', () => {
    expect(findingText('Only $5,189 in its trading pools. Selling may be nearly impossible.')).toEqual({
      finding: 'Only $5,189 in its trading pools',
      meaning: 'Selling may be nearly impossible.',
    })
  })

  it('keeps a period inside a number', () => {
    expect(findingText('$4.1M in its trading pools. Enough to sell normal amounts.').finding).toBe(
      '$4.1M in its trading pools',
    )
  })

  it('takes the whole text when there is only one sentence', () => {
    expect(findingText('Traded for 1 year.')).toEqual({ finding: 'Traded for 1 year', meaning: null })
  })

  it('survives a detail without any period', () => {
    expect(findingText('No trading history found')).toEqual({ finding: 'No trading history found', meaning: null })
  })

  it('keeps the rest of a longer text together', () => {
    expect(findingText('The 10 largest wallets hold 62%. A few sellers could move the price. Watch it.').meaning).toBe(
      'A few sellers could move the price. Watch it.',
    )
  })
})

describe('signalFinding', () => {
  it('explains a check that found something', () => {
    expect(
      signalFinding(signal('bad', 'Started trading 1 hour ago. Most rug pulls happen in the first hours.')),
    ).toEqual({ finding: 'Started trading 1 hour ago', meaning: 'Most rug pulls happen in the first hours.' })
  })

  it('leaves a check that is in order as one line', () => {
    expect(signalFinding(signal('good', '$38M in its trading pools. Enough to sell normal amounts.'))).toEqual({
      finding: '$38M in its trading pools',
      meaning: null,
    })
  })
})

describe('sortedSignals', () => {
  it('puts the worst first and an unknown status last', () => {
    const list = [signal('good', 'a.'), signal('unknown', 'b.'), signal('bad', 'c.'), signal('warn', 'd.')]
    expect(sortedSignals(list).map((item) => item.status)).toEqual(['bad', 'warn', 'good', 'unknown'])
  })
})

describe('rangesWithData', () => {
  const now = Date.parse('2026-12-10T12:00:00Z')

  it('keeps only what a young token has been trading for', () => {
    expect(rangesWithData(RANGES, '2026-12-10T11:00:00Z', now)).toEqual(['24h'])
  })

  it('keeps every range for an old token', () => {
    expect(rangesWithData(RANGES, '2024-01-01T00:00:00Z', now)).toEqual(['24h', '48h', '7d', '30d'])
  })

  it('keeps every range when the start is unknown', () => {
    expect(rangesWithData(RANGES, null, now)).toEqual(['24h', '48h', '7d', '30d'])
  })
})

describe('priceMoveText', () => {
  it('says in words what the price did', () => {
    expect(priceMoveText(-41.4, '24h')).toBe('Down 41% in 1 day')
    expect(priceMoveText(6, '30d')).toBe('Up 6% in 1 month')
  })

  it('does not pretend a standstill is a move', () => {
    expect(priceMoveText(0.2, '7d')).toBe('Barely moved in 1 week')
  })

  it('has nothing to say without a number', () => {
    expect(priceMoveText(null, '24h')).toBeNull()
  })
})

describe('changeOverPoints', () => {
  it('measures the line that is drawn', () => {
    expect(
      changeOverPoints([
        { c: 2, t: 1 },
        { c: 1, t: 2 },
      ]),
    ).toBe(-50)
  })

  it('needs two points', () => {
    expect(changeOverPoints([{ c: 2, t: 1 }])).toBeNull()
  })
})

describe('marketCapText', () => {
  it('writes how big a token is, short', () => {
    expect(marketCapText(6_900)).toBe('$6.9K')
    expect(marketCapText(210_000_000)).toBe('$210M')
    expect(marketCapText(1_400_000_000)).toBe('$1.4B')
    expect(marketCapText(820)).toBe('$820')
  })

  it('has nothing to say when it is unknown', () => {
    expect(marketCapText(null)).toBeNull()
  })
})

describe('pointTimeText', () => {
  it('names the moment under the finger', () => {
    const noon = Math.floor(new Date(2026, 11, 10, 21, 4).getTime() / 1000)
    expect(pointTimeText(noon)).toBe('Dec 10, 21:04')
  })
})

describe('evenLines', () => {
  it('splits each voice into two even halves, never one word alone', () => {
    expect(evenLines('Grrr. This one smells like trouble.')).toBe('Grrr. This one\nsmells like trouble.')
    expect(evenLines('Hmm. Something smells a bit funny.')).toBe('Hmm. Something\nsmells a bit funny.')
    expect(evenLines('Woof. Nothing smells off.')).toBe('Woof. Nothing\nsmells off.')
  })
  it('leaves a single word alone', () => {
    expect(evenLines('Woof.')).toBe('Woof.')
  })
})
