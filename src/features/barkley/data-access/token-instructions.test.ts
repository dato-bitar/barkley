import { AccountRole, address, type Instruction } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import {
  burnInstruction,
  chunkInstructions,
  closeAccountInstruction,
  revokeInstruction,
  TOKEN_2022_PROGRAM,
  TOKEN_PROGRAM,
} from '@/features/barkley/data-access/token-instructions'

const account = address('4ZPUoHCpiwWcGBWcDBPZZkFqT4rNnhyqFTrLnXWQCMnd')
const mint = address('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')
const owner = address('11111111111111111111111111111112')
const other = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')

/** `Instruction.data` is optional in the kit's type; these builders always write it. */
const bytes = (instruction: Instruction) => Array.from(instruction.data ?? [])

describe('revokeInstruction', () => {
  it('writes tag 5 with the account and its owner signing', () => {
    const instruction = revokeInstruction({ account, owner, programId: TOKEN_PROGRAM })
    expect(instruction.programAddress).toBe(TOKEN_PROGRAM)
    expect(bytes(instruction)).toEqual([5])
    expect(instruction.accounts).toEqual([
      { address: account, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ])
  })

  it('uses the token program of the account itself, so Token-2022 accounts work too', () => {
    expect(revokeInstruction({ account, owner, programId: TOKEN_2022_PROGRAM }).programAddress).toBe(TOKEN_2022_PROGRAM)
  })
})

describe('burnInstruction', () => {
  it('writes tag 8 and the raw amount as eight little-endian bytes', () => {
    const instruction = burnInstruction({ account, amount: 1n, mint, owner, programId: TOKEN_PROGRAM })
    expect(bytes(instruction)).toEqual([8, 1, 0, 0, 0, 0, 0, 0, 0])
    expect(instruction.accounts).toEqual([
      { address: account, role: AccountRole.WRITABLE },
      { address: mint, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ])
  })

  it('writes a large balance without losing a digit', () => {
    const amount = 18_446_744_073_709_551_615n
    expect(bytes(burnInstruction({ account, amount, mint, owner, programId: TOKEN_PROGRAM }))).toEqual([
      8, 255, 255, 255, 255, 255, 255, 255, 255,
    ])
  })

  it('refuses to burn nothing, which would only cost a fee', () => {
    expect(() => burnInstruction({ account, amount: 0n, mint, owner, programId: TOKEN_PROGRAM })).toThrow()
  })
})

describe('closeAccountInstruction', () => {
  it('writes tag 9 and sends the rent back to the owner', () => {
    const instruction = closeAccountInstruction({ account, owner, programId: TOKEN_PROGRAM })
    expect(bytes(instruction)).toEqual([9])
    expect(instruction.accounts).toEqual([
      { address: account, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ])
  })
})

describe('chunkInstructions', () => {
  const list = Array.from({ length: 17 }, (_, at) =>
    revokeInstruction({ account, owner, programId: at % 2 === 0 ? TOKEN_PROGRAM : TOKEN_2022_PROGRAM }),
  )

  it('fills transactions up to the limit and keeps the order', () => {
    const chunks = chunkInstructions(list, 8)
    expect(chunks.map((chunk) => chunk.length)).toEqual([8, 8, 1])
    expect(chunks.flat()).toEqual(list)
  })

  it('answers with nothing for nothing', () => {
    expect(chunkInstructions([], 8)).toEqual([])
  })

  it('never builds an empty transaction', () => {
    expect(chunkInstructions(list.slice(0, 8), 8)).toHaveLength(1)
  })
})

describe('programs', () => {
  it('knows both token programs by address', () => {
    expect(TOKEN_PROGRAM).toBe(other)
    expect(TOKEN_2022_PROGRAM).toBe('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
  })
})
