import { describe, expect, it } from 'vitest'

import { parseHoldings } from '@/features/barkley/data-access/holdings-parse'

const EMPTY = {
  approvals: [],
  approvalsTruncated: false,
  emptyAccounts: [],
  emptyAccountsRentSol: null,
  emptyAccountsTruncated: false,
  items: [],
  sol: null,
  truncated: false,
}

/** The example answer printed in docs/API.md under `GET /v1/holdings`, field for field. */
const DOCUMENTED = {
  approvals: [
    {
      approvedAmount: 1000,
      balance: 5,
      delegate: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
      frozen: false,
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
      tokenAccount: '7UX2i7SucgLMQcfZ75s3VXmZZY4YRUyJN9X1RgfMoDUi',
      unlimited: false,
    },
  ],
  approvalsTruncated: false,
  emptyAccounts: [
    {
      account: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
      closable: true,
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      programId: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
      rentSol: 0.00207408,
    },
  ],
  emptyAccountsRentSol: 0.00411336,
  emptyAccountsTruncated: false,
  items: [
    {
      account: '7UX2i7SucgLMQcfZ75s3VXmZZY4YRUyJN9X1RgfMoDUi',
      accounts: 1,
      amount: 12.5,
      decimals: 6,
      delegate: null,
      delegatedAmount: 0,
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
      rawAmount: '12500000',
      unlimited: false,
    },
  ],
  owner: 'B56RWQGf9RFw7t8gxPzrRvk5VRmB5DoF94aLoJ25YtvG',
  sol: { amount: 1.25, priceUsd: 187.5 },
  solBalance: 1.25,
  truncated: false,
}

describe('parseHoldings, the documented answer', () => {
  const view = parseHoldings(DOCUMENTED)

  it('reads the token with its account, its program and its base units', () => {
    expect(view?.items).toEqual([
      {
        account: '7UX2i7SucgLMQcfZ75s3VXmZZY4YRUyJN9X1RgfMoDUi',
        accounts: 1,
        amount: 12.5,
        decimals: 6,
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
        rawAmount: 12500000n,
      },
    ])
  })

  it('reads the priced SOL balance', () => {
    expect(view?.sol).toEqual({ amount: 1.25, priceUsd: 187.5 })
  })

  it('reads the approval with the token account and the program that owns it', () => {
    expect(view?.approvals).toEqual([
      {
        approvedAmount: 1000,
        balance: 5,
        delegate: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
        frozen: false,
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
        tokenAccount: '7UX2i7SucgLMQcfZ75s3VXmZZY4YRUyJN9X1RgfMoDUi',
        unlimited: false,
      },
    ])
  })

  it('reads the empty account with the rent it pays back and whether it can be closed', () => {
    expect(view?.emptyAccounts).toEqual([
      {
        account: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
        closable: true,
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        programId: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
        rentSol: 0.00207408,
      },
    ])
    expect(view?.emptyAccountsRentSol).toBe(0.00411336)
  })

  it('reads the three truncation flags separately', () => {
    expect([view?.truncated, view?.approvalsTruncated, view?.emptyAccountsTruncated]).toEqual([false, false, false])
  })
})

describe('parseHoldings, tokens', () => {
  it('keeps every token with a positive amount, in the server order', () => {
    const data = {
      items: [
        { amount: 12.5, mint: 'A' },
        { amount: 3, mint: 'B' },
      ],
    }
    expect(parseHoldings(data)?.items.map((item) => item.mint)).toEqual(['A', 'B'])
  })

  it('drops entries it cannot read instead of failing the wallet', () => {
    const data = {
      items: [{ amount: 1, mint: 'A' }, { mint: 'B' }, { amount: 0, mint: 'C' }, null, { amount: 2, mint: '' }],
    }
    expect(parseHoldings(data)?.items.map((item) => item.mint)).toEqual(['A'])
  })

  it('reads one account when the server does not count them, so nothing is burned by guess', () => {
    const data = {
      items: [
        { accounts: 'two', amount: 1, mint: 'A' },
        { amount: 1, mint: 'B' },
      ],
    }
    expect(parseHoldings(data)?.items.map((item) => item.accounts)).toEqual([1, 1])
  })

  it('reads how many accounts hold the same token', () => {
    expect(parseHoldings({ items: [{ accounts: 2, amount: 1, mint: 'A' }] })?.items[0]?.accounts).toBe(2)
  })

  it('reads a raw amount larger than a JavaScript number can hold', () => {
    const data = { items: [{ amount: 1, mint: 'A', rawAmount: '18446744073709551615' }] }
    expect(parseHoldings(data)?.items[0]?.rawAmount).toBe(18446744073709551615n)
  })

  it('ignores a raw amount that is not a plain count of base units', () => {
    const data = { items: [{ amount: 1, mint: 'A', rawAmount: '1.5e9' }] }
    expect(parseHoldings(data)?.items[0]?.rawAmount).toBeNull()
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
  it('reads the older plain balance, without a price', () => {
    expect(parseHoldings({ items: [], solBalance: 1.25 })?.sol).toEqual({ amount: 1.25, priceUsd: null })
  })

  it('keeps the amount when only the price is missing', () => {
    expect(parseHoldings({ items: [], sol: { amount: 2, priceUsd: null } })?.sol).toEqual({
      amount: 2,
      priceUsd: null,
    })
  })

  it('stays null when the server could not read it', () => {
    expect(parseHoldings({ items: [], solBalance: null })?.sol).toBeNull()
  })
})

describe('parseHoldings, approvals', () => {
  it('reads an unlimited approval as unlimited, whatever amount came with it', () => {
    const data = {
      approvals: [{ approvedAmount: 9, delegate: 'D', mint: 'B', tokenAccount: 'ACC', unlimited: true }],
      items: [],
    }
    expect(parseHoldings(data)?.approvals[0]).toMatchObject({ approvedAmount: 9, unlimited: true })
  })

  it('reads a frozen account and an unreadable balance', () => {
    const data = {
      approvals: [{ delegate: 'D', frozen: true, mint: 'B', tokenAccount: 'ACC' }],
      items: [],
    }
    expect(parseHoldings(data)?.approvals[0]).toMatchObject({ approvedAmount: null, balance: null, frozen: true })
  })

  it('ignores an entry without a delegate or without its token account', () => {
    const data = {
      approvals: [
        { delegate: null, mint: 'A', tokenAccount: 'ACC' },
        { delegate: 'D', mint: 'A' },
      ],
      items: [],
    }
    expect(parseHoldings(data)?.approvals).toEqual([])
  })

  it('never reads an approval out of a token entry: items describe only the biggest account', () => {
    const data = {
      items: [{ account: 'ACC', amount: 5, delegate: 'D', delegatedAmount: 2, mint: 'A' }],
    }
    expect(parseHoldings(data)?.approvals).toEqual([])
  })

  it('marks a list the server had to cut short', () => {
    expect(parseHoldings({ approvalsTruncated: true, items: [] })?.approvalsTruncated).toBe(true)
  })
})

describe('parseHoldings, empty accounts', () => {
  it('keeps what the server said about each one, closable or not', () => {
    const data = {
      emptyAccounts: [
        { account: 'E1', closable: true, mint: 'A', programId: 'TOKEN', rentSol: 0.002 },
        { account: 'E2', closable: false },
        {},
      ],
      items: [],
    }
    expect(parseHoldings(data)?.emptyAccounts).toEqual([
      { account: 'E1', closable: true, mint: 'A', programId: 'TOKEN', rentSol: 0.002 },
      { account: 'E2', closable: false, mint: null, programId: null, rentSol: null },
    ])
  })

  it('treats an account without the flag as not closable, so nothing is offered by guess', () => {
    expect(parseHoldings({ emptyAccounts: [{ account: 'E' }], items: [] })?.emptyAccounts[0]?.closable).toBe(false)
  })
})
