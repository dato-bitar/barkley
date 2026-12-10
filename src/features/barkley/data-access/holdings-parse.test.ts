import { describe, expect, it } from 'vitest'

import { parseHoldings } from '@/features/barkley/data-access/holdings-parse'

describe('parseHoldings', () => {
  it('keeps every token with a positive amount, in the server order', () => {
    const data = {
      items: [
        { amount: 12.5, mint: 'A' },
        { amount: 3, mint: 'B' },
      ],
      owner: 'W',
      truncated: false,
    }
    expect(parseHoldings(data)).toEqual([
      { amount: 12.5, mint: 'A' },
      { amount: 3, mint: 'B' },
    ])
  })

  it('drops entries it cannot read instead of failing the wallet', () => {
    const data = {
      items: [{ amount: 1, mint: 'A' }, { mint: 'B' }, { amount: 0, mint: 'C' }, null, { amount: 2, mint: '' }],
    }
    expect(parseHoldings(data)).toEqual([{ amount: 1, mint: 'A' }])
  })

  it('rejects an answer without a list', () => {
    expect(parseHoldings({ owner: 'W' })).toBeNull()
    expect(parseHoldings(null)).toBeNull()
  })
})
