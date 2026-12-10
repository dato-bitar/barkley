// Which parts of a signed-in-one-go plan the chain would actually accept. Pure: the simulation itself
// is passed in, so the splitting and the counting are testable without a network.
import type { Instruction } from '@solana/kit'

/** What one simulation said: a program refused it, it went through, or the RPC gave no answer. */
export type Simulation = 'ok' | 'failed' | 'unknown'

/** Work that fits in one transaction on its own. */
export interface SignableStep {
  instructions: readonly Instruction[]
}

export interface Screened<T> {
  kept: T[]
  /** Steps a program refused. The screens say this number out loud instead of silently dropping them. */
  skipped: number
}

/**
 * Simulates each planned transaction, and keeps what the chain did not refuse. A refused transaction
 * is tried step by step, because the reason usually sits in one account (a frozen one, a foreign close
 * authority) and must not sink its neighbours. A step the simulation could not judge is kept: an
 * unreachable RPC is no verdict, and the confirm step still checks afterwards.
 */
export async function screenTransactions<T extends SignableStep>(
  groups: readonly (readonly T[])[],
  simulate: (instructions: readonly Instruction[]) => Promise<Simulation>,
): Promise<Screened<T>> {
  const kept: T[] = []
  let skipped = 0

  for (const group of groups) {
    if (group.length === 0) continue
    const whole = await simulate(group.flatMap((step) => [...step.instructions]))
    if (whole !== 'failed') {
      kept.push(...group)
      continue
    }
    if (group.length === 1) {
      skipped += 1
      continue
    }
    for (const step of group) {
      const alone = await simulate(step.instructions)
      if (alone === 'failed') skipped += 1
      else kept.push(step)
    }
  }

  return { kept, skipped }
}
