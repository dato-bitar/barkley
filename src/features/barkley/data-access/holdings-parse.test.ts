import { describe, expect, it } from 'vitest'

import { parseHoldings } from '@/features/barkley/data-access/holdings-parse'

const EMPTY = { delegations: [], emptyAccounts: [], items: [], sol: null, truncated: false }

function token(mint: string, amount: number) {
  return { account: null, amount, decimals: null, mint, programId: null, rawAmount: null }
}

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
    expect(parseHoldings(data)?.items).toEqual([token('A', 12.5), token('B', 3)])
  })

  it('drops entries it cannot read instead of failing the wallet', () => {
    const data = {
      items: [{ amount: 1, mint: 'A' }, { mint: 'B' }, { amount: 0, mint: 'C' }, null, { amount: 2, mint: '' }],
    }
    expect(parseHoldings(data)?.items).toEqual([token('A', 1)])
  })

  it('rejects an answer without a list', () => {
    expect(parseHoldings({ owner: 'W' })).toBeNull()
    expect(parseHoldings(null)).toBeNull()
  })

  it('reads an empty wallet as empty, not as an error', () => {
    expect(parseHoldings({ items: [], owner: 'W' })).toEqual(EMPTY)
  })

  it('marks a wallet the server had to cut short', () => {
    expect(parseHoldings({ items: [], truncated: true })?.truncated).toBe(true)
  })
})

describe('parseHoldings, SOL balance', () => {
  it('reads the balance the proxy sends today, without a price', () => {
    expect(parseHoldings({ items: [], solBalance: 1.25 })?.sol).toEqual({ amount: 1.25, priceUsd: null })
  })

  it('reads the priced balance of request K2', () => {
    expect(parseHoldings({ items: [], sol: { amount: 2, priceUsd: 180.5 } })?.sol).toEqual({
      amount: 2,
      priceUsd: 180.5,
    })
  })

  it('stays null when the server could not read it', () => {
    expect(parseHoldings({ items: [], solBalance: null })?.sol).toBeNull()
  })
})

describe('parseHoldings, token account details of request K2', () => {
  it('reads the account, its program, the raw amount and the decimals', () => {
    const data = {
      items: [{ account: 'ACC', amount: 1.5, decimals: 6, mint: 'A', programId: 'TOKEN', rawAmount: '1500000' }],
    }
    expect(parseHoldings(data)?.items).toEqual([
      { account: 'ACC', amount: 1.5, decimals: 6, mint: 'A', programId: 'TOKEN', rawAmount: 1500000n },
    ])
  })

  it('reads a raw amount larger than a JavaScript number can hold', () => {
    const data = { items: [{ amount: 1, mint: 'A', rawAmount: '18446744073709551615' }] }
    expect(parseHoldings(data)?.items[0]?.rawAmount).toBe(18446744073709551615n)
  })

  it('ignores a raw amount that is not a plain count of base units', () => {
    const data = { items: [{ amount: 1, mint: 'A', rawAmount: '1.5e9' }] }
    expect(parseHoldings(data)?.items[0]?.rawAmount).toBeNull()
  })

  it('lists the empty accounts, so Clean up can offer to close them', () => {
    const data = { emptyAccounts: [{ account: 'E1', programId: 'TOKEN' }, { account: 'E2' }, {}], items: [] }
    expect(parseHoldings(data)?.emptyAccounts).toEqual([
      { account: 'E1', programId: 'TOKEN' },
      { account: 'E2', programId: null },
    ])
  })
})

describe('parseHoldings, approvals', () => {
  it('reads the proxy approvals, unlimited ones included', () => {
    const data = {
      approvals: [
        { approvedAmount: 1000, delegate: 'D1', mint: 'A', tokenAccount: 'ACC1', unlimited: false },
        { approvedAmount: 9, delegate: 'D2', mint: 'B', tokenAccount: 'ACC2', unlimited: true },
      ],
      items: [],
    }
    expect(parseHoldings(data)?.delegations).toEqual([
      { account: 'ACC1', amount: 1000, delegate: 'D1', mint: 'A', programId: null, unlimited: false },
      { account: 'ACC2', amount: 9, delegate: 'D2', mint: 'B', programId: null, unlimited: true },
    ])
  })

  it('reads an approval carried on a token entry (request K2)', () => {
    const data = {
      items: [{ account: 'ACC', amount: 5, delegate: 'D', delegatedAmount: 2, mint: 'A', programId: 'TOKEN' }],
    }
    expect(parseHoldings(data)?.delegations).toEqual([
      { account: 'ACC', amount: 2, delegate: 'D', mint: 'A', programId: 'TOKEN', unlimited: false },
    ])
  })

  it('never lists the same token account twice', () => {
    const data = {
      approvals: [{ approvedAmount: 1000, delegate: 'D', mint: 'A', tokenAccount: 'ACC' }],
      items: [{ account: 'ACC', amount: 5, delegate: 'D', delegatedAmount: 1000, mint: 'A' }],
    }
    expect(parseHoldings(data)?.delegations).toHaveLength(1)
  })

  it('ignores an entry without a delegate, which is the normal case', () => {
    const data = { items: [{ account: 'ACC', amount: 5, delegate: null, mint: 'A' }] }
    expect(parseHoldings(data)?.delegations).toEqual([])
  })

  it('stays empty while the server reports no approvals', () => {
    expect(parseHoldings({ items: [] })?.delegations).toEqual([])
  })
})
