// Asks the network what a transaction would do, before the wallet is asked to sign it (backend note 14).
// Token-2022 accounts can refuse a burn or a close for reasons the app cannot see, and a wallet prompt
// that ends in a failed transaction costs a fee and explains nothing.
import {
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from '@solana/kit'

import type { Simulation } from '@/features/barkley/data-access/simulate-steps'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

type Lifetime = Awaited<ReturnType<ReturnType<typeof mainnetRpc.getLatestBlockhash>['send']>>['value']

/**
 * A simulator for one run. It reads one blockhash and reuses it for every step: the RPC replaces it
 * anyway (`replaceRecentBlockhash`), and the message only needs one to compile at all.
 * The owner signs nothing here, so signatures are not verified.
 */
export function transactionSimulator(owner: Address): (instructions: readonly Instruction[]) => Promise<Simulation> {
  let lifetime: Promise<Lifetime | null> | null = null

  const blockhash = () => {
    lifetime ??= mainnetRpc
      .getLatestBlockhash()
      .send()
      .then(({ value }) => value)
      .catch(() => null)
    return lifetime
  }

  return async (instructions) => {
    try {
      const recent = await blockhash()
      if (!recent) return 'unknown'
      const message = pipe(
        createTransactionMessage({ version: 0 }),
        (draft) => setTransactionMessageFeePayer(owner, draft),
        (draft) => setTransactionMessageLifetimeUsingBlockhash(recent, draft),
        (draft) => appendTransactionMessageInstructions(instructions, draft),
      )
      const wire = getBase64EncodedWireTransaction(compileTransaction(message))
      const { value } = await mainnetRpc
        .simulateTransaction(wire, { encoding: 'base64', replaceRecentBlockhash: true, sigVerify: false })
        .send()
      return value.err === null ? 'ok' : 'failed'
    } catch {
      // An RPC we cannot reach is no verdict: nothing is dropped because of it.
      return 'unknown'
    }
  }
}
