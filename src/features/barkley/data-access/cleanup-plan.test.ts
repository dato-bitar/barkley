import { address } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import {
  cleanupPlan,
  emptyAccountsSolBack,
  isClosable,
  packTransactions,
  RENT_PER_TOKEN_ACCOUNT_SOL,
  stepsSolBack,
  type WalletAccounts,
} from '@/features/barkley/data-access/cleanup-plan'
import type { EmptyAccount, Holding } from '@/features/barkley/data-access/holdings'
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from '@/features/barkley/data-access/token-instructions'

const owner = address('11111111111111111111111111111112')
const junkMint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const otherMint = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
const SAMPLE_ACCOUNTS = [
  '4ZPUoHCpiwWcGBWcDBPZZkFqT4rNnhyqFTrLnXWQCMnd',
  '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
  'Dr4iNEr7LWhNhNPj9vFwgWspfVu3CCJYdCPg7UzZ7xa8',
  'So11111111111111111111111111111111111111112',
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
  'MNDEFzGvMt87ueuHvVU9VcTqsAP5b3fTGPsHuuPA5ey',
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
]

let next = 0
const nextAccount = () => SAMPLE_ACCOUNTS[next++ % SAMPLE_ACCOUNTS.length] as string

function holding(overrides: Partial<Holding> = {}): Holding {
  return {
    account: nextAccount(),
    accounts: 1,
    amount: 1,
    decimals: 6,
    mint: junkMint,
    programId: TOKEN_PROGRAM,
    rawAmount: 1_000_000n,
    ...overrides,
  }
}

function empty(overrides: Partial<EmptyAccount> = {}): EmptyAccount {
  return {
    account: nextAccount(),
    closable: true,
    mint: otherMint,
    programId: TOKEN_PROGRAM,
    rentSol: 0.00203928,
    ...overrides,
  }
}

const wallet = (parts: Partial<WalletAccounts> = {}): WalletAccounts => ({
  emptyAccounts: [],
  items: [],
  ...parts,
})

describe('isClosable', () => {
  it('follows the server, which checked the account against the token programs', () => {
    expect(isClosable(empty())).toBe(true)
    expect(isClosable(empty({ closable: false }))).toBe(false)
  })
})

describe('cleanupPlan', () => {
  it('burns only the ticked mints and closes every closable empty account', () => {
    const ticked = holding()
    const unticked = holding({ mint: otherMint })
    const free = empty()
    const plan = cleanupPlan(
      wallet({ emptyAccounts: [free], items: [ticked, unticked] }),
      { burnMints: [junkMint], closeEmpty: true },
      owner,
    )
    expect(plan.burn.map((target) => target.account)).toEqual([ticked.account])
    expect(plan.closeEmpty.map((target) => target.account)).toEqual([free.account])
    expect(plan.skipped).toBe(0)
  })

  it('burns the exact base units the server reported and closes the same account right after', () => {
    const ticked = holding({ rawAmount: 18446744073709551615n })
    const plan = cleanupPlan(wallet({ items: [ticked] }), { burnMints: [junkMint], closeEmpty: false }, owner)
    const [step] = plan.steps
    expect(step?.instructions.map((instruction) => instruction.data?.[0])).toEqual([8, 9])
    expect(Array.from(step?.instructions[0]?.data ?? []).slice(1)).toEqual([255, 255, 255, 255, 255, 255, 255, 255])
  })

  it('sends each instruction to the program that owns the account', () => {
    const plan = cleanupPlan(
      wallet({ emptyAccounts: [empty({ programId: TOKEN_2022_PROGRAM })] }),
      { burnMints: [], closeEmpty: true },
      owner,
    )
    expect(plan.steps[0]?.instructions[0]?.programAddress).toBe(TOKEN_2022_PROGRAM)
  })

  it('skips a junk token held in several accounts: the server describes only the biggest one', () => {
    const spread = holding({ accounts: 3 })
    const plan = cleanupPlan(wallet({ items: [spread] }), { burnMints: [junkMint], closeEmpty: false }, owner)
    expect(plan.burn).toEqual([])
    expect(plan.skipped).toBe(1)
  })

  it('skips a token whose account, program or base units the server did not send', () => {
    const items = [holding({ account: null }), holding({ programId: null }), holding({ rawAmount: null })]
    const plan = cleanupPlan(wallet({ items }), { burnMints: [junkMint], closeEmpty: false }, owner)
    expect(plan.steps).toEqual([])
    expect(plan.skipped).toBe(3)
  })

  it('leaves the accounts the server refuses, and counts them so the screen can say so', () => {
    const plan = cleanupPlan(
      wallet({ emptyAccounts: [empty(), empty({ closable: false })] }),
      { burnMints: [], closeEmpty: true },
      owner,
    )
    expect(plan.closeEmpty).toHaveLength(1)
    expect(plan.skipped).toBe(1)
  })

  it('keeps empty accounts when the user unticked them', () => {
    const plan = cleanupPlan(wallet({ emptyAccounts: [empty()] }), { burnMints: [], closeEmpty: false }, owner)
    expect(plan.steps).toEqual([])
    expect(plan.skipped).toBe(0)
  })
})

describe('stepsSolBack', () => {
  it('adds up the rent the server priced, exactly', () => {
    const plan = cleanupPlan(
      wallet({ emptyAccounts: [empty({ rentSol: 0.002 }), empty({ rentSol: 0.00207408 })] }),
      { burnMints: [], closeEmpty: true },
      owner,
    )
    expect(stepsSolBack(plan.steps)).toEqual({ exact: true, solBack: 0.002 + 0.00207408 })
  })

  it('falls back to the estimate for a burned account, and then the sum is not exact', () => {
    const plan = cleanupPlan(wallet({ items: [holding()] }), { burnMints: [junkMint], closeEmpty: false }, owner)
    expect(stepsSolBack(plan.steps)).toEqual({ exact: false, solBack: RENT_PER_TOKEN_ACCOUNT_SOL })
  })
})

describe('emptyAccountsSolBack', () => {
  it('counts only the accounts that can be closed', () => {
    const accounts = [empty({ rentSol: 0.002 }), empty({ closable: false, rentSol: 0.009 })]
    expect(emptyAccountsSolBack(accounts)).toEqual({ exact: true, solBack: 0.002 })
  })

  it('is not exact when the server priced one of them with nothing', () => {
    expect(emptyAccountsSolBack([empty({ rentSol: null })])).toEqual({
      exact: false,
      solBack: RENT_PER_TOKEN_ACCOUNT_SOL,
    })
  })

  it('answers zero for a wallet with nothing to close', () => {
    expect(emptyAccountsSolBack([])).toEqual({ exact: true, solBack: 0 })
  })
})

describe('packTransactions', () => {
  it('never splits a burn from its close, and keeps each transaction at eight instructions or fewer', () => {
    const items = Array.from({ length: 5 }, () => holding())
    const plan = cleanupPlan(wallet({ items }), { burnMints: [junkMint], closeEmpty: false }, owner)
    const transactions = packTransactions(plan.steps)
    expect(transactions.map((transaction) => transaction.instructions.length)).toEqual([8, 2])
    expect(transactions.map((transaction) => transaction.burned)).toEqual([4, 1])
  })

  it('counts burned tokens and closed empty accounts per transaction', () => {
    const items = [holding()]
    const emptyAccounts = Array.from({ length: 7 }, () => empty())
    const plan = cleanupPlan(wallet({ emptyAccounts, items }), { burnMints: [junkMint], closeEmpty: true }, owner)
    const transactions = packTransactions(plan.steps)
    expect(transactions.map(({ burned, emptyClosed }) => [burned, emptyClosed])).toEqual([
      [1, 6],
      [0, 1],
    ])
  })

  it('keeps the steps, so a refused transaction can be retried step by step', () => {
    const plan = cleanupPlan(wallet({ items: [holding()] }), { burnMints: [junkMint], closeEmpty: false }, owner)
    expect(packTransactions(plan.steps)[0]?.steps).toEqual(plan.steps)
  })
})
