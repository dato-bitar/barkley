// What Clean up will do, decided before anything is signed: the screen reads it back, the wallet signs it.
// Pure, and built from the wallet the server described (API.md, `GET /v1/holdings`), so the review step
// and the transactions are made of the very same accounts.
import { address, type Address, type Instruction } from '@solana/kit'

import type { EmptyAccount, Holding } from '@/features/barkley/data-access/holdings'
import { burnInstruction, chunkSteps, closeAccountInstruction } from '@/features/barkley/data-access/token-instructions'

/**
 * Rent a plain SPL token account holds (165 bytes). Only a fallback: the server prices every empty
 * account itself. A junk account is not empty yet, so its rent is this estimate until it is closed.
 */
export const RENT_PER_TOKEN_ACCOUNT_SOL = 0.00203928

export interface CleanupChoice {
  /** Junk mints the user ticked: everything in them is burned and the account closed. */
  burnMints: readonly string[]
  /** Close every empty token account the server says can be closed. */
  closeEmpty: boolean
}

/** One junk token account that will be emptied and closed. */
export interface BurnTarget {
  mint: Address
  account: Address
  /** Token or Token-2022, whichever program owns the account. */
  programId: Address
  /** Base units, exactly as the chain holds them: this is what is burned. */
  rawAmount: bigint
  /** The same balance in human-readable units, for the review line. */
  amount: number
}

/** One account's work. A burn and its close are one step, so they always land in the same transaction. */
export interface CleanupStep {
  kind: 'burn' | 'close-empty'
  instructions: Instruction[]
  /** SOL the step pays back, as the server priced it. Null when it priced nothing for the account. */
  rentSol: number | null
}

/** One empty account that will be closed, with the rent the server priced for it. */
export interface CloseTarget {
  account: Address
  programId: Address
  rentSol: number | null
}

export interface CleanupPlan {
  burn: BurnTarget[]
  closeEmpty: CloseTarget[]
  /** Accounts the user asked for that cannot be cleaned up from here, so the screen can say so. */
  skipped: number
  steps: CleanupStep[]
}

export interface CleanupTransaction {
  instructions: Instruction[]
  /** The steps it is made of, so a transaction the chain refuses can be retried step by step. */
  steps: CleanupStep[]
  burned: number
  emptyClosed: number
}

/** The wallet as the server listed it: the tokens, and the accounts with nothing in them. */
export interface WalletAccounts {
  items: readonly Holding[]
  emptyAccounts: readonly EmptyAccount[]
}

function toAddress(value: string | null): Address | null {
  try {
    return value === null ? null : address(value)
  } catch {
    return null
  }
}

/**
 * Whether the token program will let this empty account be closed. The server works that out from the
 * account itself (a foreign close authority, withheld Token-2022 fees, a confidential balance), and a
 * frozen empty account IS closable, so nothing is judged again here.
 */
export function isClosable(account: EmptyAccount): boolean {
  return account.closable
}

/**
 * The one account a junk token can be burned from. Null when the token sits in several accounts: the
 * server describes only the biggest one, so burning would leave the rest behind without saying so.
 */
function burnTargetOf(item: Holding): BurnTarget | null {
  if (item.accounts !== 1 || item.rawAmount === null || item.rawAmount <= 0n) return null
  const account = toAddress(item.account)
  const programId = toAddress(item.programId)
  const mint = toAddress(item.mint)
  if (account === null || programId === null || mint === null) return null
  return { account, amount: item.amount, mint, programId, rawAmount: item.rawAmount }
}

/** The account to close, or null when it would be refused or its program cannot be named. */
function closeTargetOf(entry: EmptyAccount): CloseTarget | null {
  const account = toAddress(entry.account)
  const programId = toAddress(entry.programId)
  if (!isClosable(entry) || account === null || programId === null) return null
  return { account, programId, rentSol: entry.rentSol }
}

export function cleanupPlan(wallet: WalletAccounts, choice: CleanupChoice, owner: Address): CleanupPlan {
  const ticked = new Set(choice.burnMints)
  const wantBurn = wallet.items.filter((item) => ticked.has(item.mint))
  const wantClose = choice.closeEmpty ? wallet.emptyAccounts : []
  const burn = wantBurn.flatMap((item) => {
    const target = burnTargetOf(item)
    return target === null ? [] : [target]
  })
  const closeEmpty = wantClose.flatMap((entry) => {
    const target = closeTargetOf(entry)
    return target === null ? [] : [target]
  })

  return {
    burn,
    closeEmpty,
    skipped: wantBurn.length - burn.length + (wantClose.length - closeEmpty.length),
    steps: [
      ...burn.map((target): CleanupStep => ({
        instructions: [
          burnInstruction({
            account: target.account,
            amount: target.rawAmount,
            mint: target.mint,
            owner,
            programId: target.programId,
          }),
          closeAccountInstruction({ account: target.account, owner, programId: target.programId }),
        ],
        kind: 'burn',
        // Nobody prices a junk account: it still holds tokens, so the estimate stands in.
        rentSol: null,
      })),
      ...closeEmpty.map((target): CleanupStep => ({
        instructions: [closeAccountInstruction({ account: target.account, owner, programId: target.programId })],
        kind: 'close-empty',
        rentSol: target.rentSol,
      })),
    ],
  }
}

/** An unpriced account falls back to the estimate, and then the sum is no longer exact. */
function solBackOf(rents: readonly (number | null)[]): { exact: boolean; solBack: number } {
  return {
    exact: rents.every((rent) => rent !== null),
    solBack: rents.reduce<number>((sum, rent) => sum + (rent ?? RENT_PER_TOKEN_ACCOUNT_SOL), 0),
  }
}

/** What these steps pay back in SOL, and whether the server priced every account in them. */
export function stepsSolBack(steps: readonly CleanupStep[]): { exact: boolean; solBack: number } {
  return solBackOf(steps.map((step) => step.rentSol))
}

/** What closing the empty accounts would pay back. Only the closable ones count: the rest stay. */
export function emptyAccountsSolBack(accounts: readonly EmptyAccount[]): { exact: boolean; solBack: number } {
  return solBackOf(accounts.filter(isClosable).map((account) => account.rentSol))
}

/** Whole steps into transactions of at most eight instructions, counting what each one does. */
export function packTransactions(steps: readonly CleanupStep[]): CleanupTransaction[] {
  return chunkSteps(steps).map((group) => ({
    burned: group.filter((step) => step.kind === 'burn').length,
    emptyClosed: group.filter((step) => step.kind === 'close-empty').length,
    instructions: group.flatMap((step) => step.instructions),
    steps: [...group],
  }))
}
