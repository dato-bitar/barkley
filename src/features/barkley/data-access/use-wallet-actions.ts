// The two things the Wallet page really does on chain: take back approvals, and clean up junk.
// Every transaction is simulated first, so a step the chain would refuse never reaches the wallet
// prompt. Each one is then confirmed before the next is sent, so when one fails the user is told
// exactly what already happened instead of "something went wrong" after half a clean-up.
import type { Address, Instruction, Signature } from '@solana/kit'
import { useMutation } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback } from 'react'

import { type CleanupPlan, packTransactions, stepsSolBack } from '@/features/barkley/data-access/cleanup-plan'
import type { TokenApproval } from '@/features/barkley/data-access/holdings'
import { screenTransactions, type SignableStep } from '@/features/barkley/data-access/simulate-steps'
import { transactionSimulator } from '@/features/barkley/data-access/simulate-transaction'
import { chunkSteps, revokeInstruction, TOKEN_PROGRAM } from '@/features/barkley/data-access/token-instructions'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

const CONFIRM_EVERY_MS = 1_500
const CONFIRM_TRIES = 40

export interface CleanupResult {
  burned: number
  emptyClosed: number
  /** SOL the closed accounts pay back. */
  solBack: number
  /** True when the server priced every closed account: then the figure above is exact. */
  solBackExact: boolean
  /** Accounts the simulation took out of the plan, so the done screen can name them. */
  skipped: number
  /** Confirmed transactions, in order. */
  signatures: string[]
  /** Set when a later transaction failed after earlier ones went through. */
  failure: unknown
}

export interface RevokeResult {
  revoked: number
  /** Approvals the chain refused to take back right now (a frozen account, for instance). */
  skipped: number
  failure: unknown
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** One status read. A busy public RPC is no answer: then the next try asks again. */
async function readStatus(signature: string) {
  try {
    const { value } = await mainnetRpc.getSignatureStatuses([signature as Signature]).send()
    return value[0] ?? null
  } catch {
    return null
  }
}

/**
 * Waits until the network has confirmed the transaction, and throws when it failed there.
 * A step whose status never arrives is reported as not confirmed, never as failed: it may still land.
 */
async function confirm(signature: string): Promise<void> {
  for (let attempt = 0; attempt < CONFIRM_TRIES; attempt += 1) {
    const status = await readStatus(signature)
    if (status?.err) throw new Error('The Solana network refused this step. Nothing in it was changed.')
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return
    await wait(CONFIRM_EVERY_MS)
  }
  throw new Error('A step was sent but is not confirmed yet. Pull down to refresh in a minute.')
}

/**
 * Sends the transactions one by one, each after the last is confirmed. Returns the confirmed ones and
 * the error that stopped the rest. Throws only when the very first one failed, so nothing happened.
 */
function useSendInOrder() {
  const { sendTransactions } = useMobileWallet()
  return useCallback(
    async (transactions: readonly Instruction[][]): Promise<{ failure: unknown; signatures: string[] }> => {
      const signatures: string[] = []
      for (const instructions of transactions) {
        try {
          const signature = await sendTransactions(instructions)
          await confirm(signature)
          signatures.push(signature)
        } catch (failure) {
          if (signatures.length === 0) throw failure
          return { failure, signatures }
        }
      }
      return { failure: null, signatures }
    },
    [sendTransactions],
  )
}

/** One revoke, kept next to its approval so a refused one can be named and counted. */
interface RevokeStep extends SignableStep {
  instructions: Instruction[]
}

/**
 * Takes back the approvals the user ticked. Moves no tokens; it only costs the network fee.
 * The token account and its program both come from the server, so nothing has to be looked up.
 */
export function useRevokeApprovals(owner: Address) {
  const send = useSendInOrder()

  return useMutation({
    mutationFn: async (approvals: readonly TokenApproval[]): Promise<RevokeResult> => {
      if (approvals.length === 0) return { failure: null, revoked: 0, skipped: 0 }
      const steps = approvals.map((approval): RevokeStep => ({
        instructions: [
          revokeInstruction({
            account: approval.tokenAccount as Address,
            owner,
            // The server names the program; the plain token program is only a last resort.
            programId: (approval.programId ?? TOKEN_PROGRAM) as Address,
          }),
        ],
      }))
      const { kept, skipped } = await screenTransactions(chunkSteps(steps), transactionSimulator(owner))
      if (kept.length === 0) throw new Error('None of these approvals can be taken back right now.')
      const transactions = chunkSteps(kept)
      const { failure, signatures } = await send(
        transactions.map((group) => group.flatMap((step) => step.instructions)),
      )
      const revoked = transactions.slice(0, signatures.length).reduce((sum, group) => sum + group.length, 0)
      return { failure, revoked, skipped }
    },
  })
}

/**
 * Carries out the plan the user read back: burns the ticked junk, closes those accounts and the empty ones.
 * The plan holds the exact amounts the user saw; if a balance changed since, that transaction fails
 * whole on chain and burns nothing more than was shown.
 */
export function useCleanupWallet(owner: Address) {
  const send = useSendInOrder()

  return useMutation({
    mutationFn: async (plan: CleanupPlan): Promise<CleanupResult> => {
      if (plan.steps.length === 0) throw new Error('Nothing was selected, so nothing was signed.')
      const planned = packTransactions(plan.steps).map((transaction) => transaction.steps)
      const screened = await screenTransactions(planned, transactionSimulator(owner))
      if (screened.kept.length === 0) throw new Error('None of this can be cleaned up right now.')

      const transactions = packTransactions(screened.kept)
      const { failure, signatures } = await send(transactions.map((transaction) => transaction.instructions))
      const done = transactions.slice(0, signatures.length)
      const { exact, solBack } = stepsSolBack(done.flatMap((transaction) => transaction.steps))
      return {
        burned: done.reduce((sum, transaction) => sum + transaction.burned, 0),
        emptyClosed: done.reduce((sum, transaction) => sum + transaction.emptyClosed, 0),
        failure,
        signatures,
        // Only what the simulation took out: what the plan already left out was said on the review step.
        skipped: screened.skipped,
        solBack,
        solBackExact: exact,
      }
    },
  })
}
