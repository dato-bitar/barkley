import type { Instruction } from '@solana/kit'
import { address } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import { screenTransactions, type Simulation } from '@/features/barkley/data-access/simulate-steps'

const programAddress = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')

/** A step is only recognised by its instructions here, so one byte of data is enough to tell them apart. */
function step(tag: number) {
  return { instructions: [{ data: new Uint8Array([tag]), programAddress }] as Instruction[] }
}

/** A simulation that refuses every transaction containing one of these tags, and records what it saw. */
function refusing(tags: readonly number[], answer: Simulation = 'failed') {
  const seen: number[][] = []
  const simulate = async (instructions: readonly Instruction[]): Promise<Simulation> => {
    const batch = instructions.map((instruction) => instruction.data?.[0] ?? -1)
    seen.push(batch)
    return batch.some((tag) => tags.includes(tag)) ? answer : 'ok'
  }
  return { seen, simulate }
}

describe('screenTransactions', () => {
  it('keeps everything when the simulation is happy, and asks once per transaction', async () => {
    const groups = [[step(1), step(2)], [step(3)]]
    const { seen, simulate } = refusing([])
    expect(await screenTransactions(groups, simulate)).toEqual({ kept: groups.flat(), skipped: 0 })
    expect(seen).toEqual([[1, 2], [3]])
  })

  it('drops only the refused step and keeps its neighbours', async () => {
    const good = step(1)
    const bad = step(2)
    const { seen, simulate } = refusing([2])
    expect(await screenTransactions([[good, bad, step(3)]], simulate)).toEqual({
      kept: [good, step(3)],
      skipped: 1,
    })
    // The whole transaction first, then each step on its own.
    expect(seen).toEqual([[1, 2, 3], [1], [2], [3]])
  })

  it('does not retry a single-step transaction it already judged', async () => {
    const { seen, simulate } = refusing([1])
    expect(await screenTransactions([[step(1)]], simulate)).toEqual({ kept: [], skipped: 1 })
    expect(seen).toEqual([[1]])
  })

  it('keeps a step the simulation could not judge, because an unreachable RPC is no verdict', async () => {
    const { simulate } = refusing([1], 'unknown')
    const steps = [step(1), step(2)]
    expect(await screenTransactions([steps], simulate)).toEqual({ kept: steps, skipped: 0 })
  })

  it('counts every refused step across several transactions', async () => {
    const groups = [
      [step(1), step(2)],
      [step(3), step(4)],
    ]
    const { simulate } = refusing([2, 3, 4])
    expect(await screenTransactions(groups, simulate)).toEqual({ kept: [step(1)], skipped: 3 })
  })

  it('answers with nothing for nothing', async () => {
    const { seen, simulate } = refusing([])
    expect(await screenTransactions([[]], simulate)).toEqual({ kept: [], skipped: 0 })
    expect(seen).toEqual([])
  })
})
