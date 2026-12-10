// What Clean up will do, decided before anything is signed: the screen reads it back, the wallet signs it.
// Pure, so the review step and the transactions are built from the very same accounts.
import type { Address, Instruction } from '@solana/kit'

import {
  burnInstruction,
  closeAccountInstruction,
  INSTRUCTIONS_PER_TRANSACTION,
  TOKEN_2022_PROGRAM,
} from '@/features/barkley/data-access/token-instructions'
import type { TokenAccount } from '@/features/barkley/data-access/use-token-accounts'

/**
 * Token-2022 extensions that do not stop an account from being closed. Anything else (confidential
 * transfers, unknown ones) is left alone: one refused close would sink every pair in its transaction.
 */
const CLOSABLE_EXTENSIONS = new Set([
  'cpiGuard',
  'immutableOwner',
  'memoTransfer',
  'nonTransferableAccount',
  'transferFeeAmount',
  'transferHookAccount',
])

export interface CleanupChoice {
  /** Junk mints the user ticked: everything in them is burned and the account closed. */
  burnMints: readonly string[]
  /** Close every token account that is already empty. */
  closeEmpty: boolean
}

/** One account's work. A burn and its close are one step, so they always land in the same transaction. */
export interface CleanupStep {
  kind: 'burn' | 'close-empty'
  instructions: Instruction[]
}

export interface CleanupPlan {
  burn: TokenAccount[]
  closeEmpty: TokenAccount[]
  /** Accounts the user asked for that the chain would refuse (frozen, wrapped SOL, unusual extensions). */
  skipped: number
  steps: CleanupStep[]
}

export interface CleanupTransaction {
  instructions: Instruction[]
  burned: number
  emptyClosed: number
}

/** Whether the token program will let this account be closed once it is empty. */
export function isClosable(account: TokenAccount): boolean {
  if (account.frozen || account.native) return false
  if (account.programId !== TOKEN_2022_PROGRAM) return account.extensions.length === 0
  return account.withheld === 0n && account.extensions.every((name) => CLOSABLE_EXTENSIONS.has(name))
}

export function cleanupPlan(accounts: readonly TokenAccount[], choice: CleanupChoice, owner: Address): CleanupPlan {
  const ticked = new Set(choice.burnMints)
  const wantBurn = accounts.filter((account) => ticked.has(account.mint) && account.rawAmount > 0n)
  const wantClose = choice.closeEmpty ? accounts.filter((account) => account.rawAmount === 0n) : []
  const burn = wantBurn.filter(isClosable)
  const closeEmpty = wantClose.filter(isClosable)
  const close = (account: TokenAccount) =>
    closeAccountInstruction({ account: account.account, owner, programId: account.programId })

  return {
    burn,
    closeEmpty,
    skipped: wantBurn.length - burn.length + (wantClose.length - closeEmpty.length),
    steps: [
      ...burn.map((account): CleanupStep => ({
        instructions: [
          burnInstruction({
            account: account.account,
            amount: account.rawAmount,
            mint: account.mint,
            owner,
            programId: account.programId,
          }),
          close(account),
        ],
        kind: 'burn',
      })),
      ...closeEmpty.map((account): CleanupStep => ({ instructions: [close(account)], kind: 'close-empty' })),
    ],
  }
}

/** Whole steps into transactions of at most eight instructions, counting what each one does. */
export function packTransactions(steps: readonly CleanupStep[]): CleanupTransaction[] {
  const transactions: CleanupTransaction[] = []
  for (const step of steps) {
    const last = transactions.at(-1)
    const fits = last && last.instructions.length + step.instructions.length <= INSTRUCTIONS_PER_TRANSACTION
    const target = fits ? last : { burned: 0, emptyClosed: 0, instructions: [] }
    if (!fits) transactions.push(target)
    target.instructions.push(...step.instructions)
    if (step.kind === 'burn') target.burned += 1
    else target.emptyClosed += 1
  }
  return transactions
}
