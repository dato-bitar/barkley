import { address } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import { cleanupPlan, isClosable, packTransactions } from '@/features/barkley/data-access/cleanup-plan'
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from '@/features/barkley/data-access/token-instructions'
import type { TokenAccount } from '@/features/barkley/data-access/use-token-accounts'

const owner = address('11111111111111111111111111111112')
const junkMint = address('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')
const otherMint = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB')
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
function tokenAccount(overrides: Partial<TokenAccount> = {}): TokenAccount {
  const account = address(SAMPLE_ACCOUNTS[next++ % SAMPLE_ACCOUNTS.length] as string)
  return {
    account,
    decimals: 6,
    delegate: null,
    delegatedAmount: 0n,
    extensions: [],
    frozen: false,
    mint: junkMint,
    native: false,
    programId: TOKEN_PROGRAM,
    rawAmount: 0n,
    withheld: 0n,
    ...overrides,
  }
}

describe('isClosable', () => {
  it('closes a plain token account', () => {
    expect(isClosable(tokenAccount())).toBe(true)
  })

  it('leaves frozen and wrapped SOL accounts alone: the chain would refuse them', () => {
    expect(isClosable(tokenAccount({ frozen: true }))).toBe(false)
    expect(isClosable(tokenAccount({ native: true }))).toBe(false)
  })

  it('accepts the harmless Token-2022 extensions and refuses the rest', () => {
    const base = { programId: TOKEN_2022_PROGRAM }
    expect(isClosable(tokenAccount({ ...base, extensions: ['immutableOwner'] }))).toBe(true)
    expect(isClosable(tokenAccount({ ...base, extensions: ['confidentialTransferAccount'] }))).toBe(false)
  })

  it('refuses an account that still holds withheld transfer fees', () => {
    const fees = { extensions: ['transferFeeAmount'], programId: TOKEN_2022_PROGRAM }
    expect(isClosable(tokenAccount({ ...fees, withheld: 0n }))).toBe(true)
    expect(isClosable(tokenAccount({ ...fees, withheld: 5n }))).toBe(false)
  })
})

describe('cleanupPlan', () => {
  it('burns only the ticked mints, closes every empty account, and burns nothing unticked', () => {
    const ticked = tokenAccount({ rawAmount: 500n })
    const unticked = tokenAccount({ mint: otherMint, rawAmount: 900n })
    const empty = tokenAccount({ mint: otherMint })
    const plan = cleanupPlan([ticked, unticked, empty], { burnMints: [junkMint], closeEmpty: true }, owner)
    expect(plan.burn.map((account) => account.account)).toEqual([ticked.account])
    expect(plan.closeEmpty.map((account) => account.account)).toEqual([empty.account])
    expect(plan.skipped).toBe(0)
  })

  it('burns the exact raw amount and closes the same account right after', () => {
    const ticked = tokenAccount({ rawAmount: 18446744073709551615n })
    const [step] = cleanupPlan([ticked], { burnMints: [junkMint], closeEmpty: false }, owner).steps
    expect(step?.instructions.map((instruction) => instruction.data?.[0])).toEqual([8, 9])
    expect(Array.from(step?.instructions[0]?.data ?? []).slice(1)).toEqual([255, 255, 255, 255, 255, 255, 255, 255])
  })

  it('keeps empty accounts when the user unticked them', () => {
    const plan = cleanupPlan([tokenAccount()], { burnMints: [], closeEmpty: false }, owner)
    expect(plan.steps).toEqual([])
  })

  it('skips accounts the chain would refuse, and counts them so the screen can say so', () => {
    const frozen = tokenAccount({ frozen: true, rawAmount: 10n })
    const plan = cleanupPlan(
      [frozen, tokenAccount({ frozen: true })],
      { burnMints: [junkMint], closeEmpty: true },
      owner,
    )
    expect(plan.steps).toEqual([])
    expect(plan.skipped).toBe(2)
  })
})

describe('packTransactions', () => {
  it('never splits a burn from its close, and keeps each transaction at eight instructions or fewer', () => {
    const accounts = Array.from({ length: 5 }, () => tokenAccount({ rawAmount: 1n }))
    const plan = cleanupPlan(accounts, { burnMints: [junkMint], closeEmpty: false }, owner)
    const transactions = packTransactions(plan.steps)
    expect(transactions.map((transaction) => transaction.instructions.length)).toEqual([8, 2])
    expect(transactions.map((transaction) => transaction.burned)).toEqual([4, 1])
  })

  it('counts burned tokens and closed empty accounts per transaction', () => {
    const accounts = [
      tokenAccount({ rawAmount: 1n }),
      ...Array.from({ length: 7 }, () => tokenAccount({ mint: otherMint })),
    ]
    const plan = cleanupPlan(accounts, { burnMints: [junkMint], closeEmpty: true }, owner)
    const transactions = packTransactions(plan.steps)
    expect(transactions.map(({ burned, emptyClosed }) => [burned, emptyClosed])).toEqual([
      [1, 6],
      [0, 1],
    ])
  })
})
