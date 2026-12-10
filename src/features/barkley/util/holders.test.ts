import { describe, expect, it } from 'vitest'

import type { Holder } from '@/features/barkley/data-access/barkley-api'
import { topHoldersShare } from '@/features/barkley/util/holders'

function holder(percentage: number | null): Holder {
  return { address: 'w', label: null, percentage, valueUsd: null }
}

describe('topHoldersShare', () => {
  it('adds up the percentages it has', () => {
    expect(topHoldersShare([holder(20), holder(11.5), holder(3)])).toBeCloseTo(34.5)
  })
  it('ignores holders without a percentage but keeps the rest', () => {
    expect(topHoldersShare([holder(20), holder(null), holder(5)])).toBe(25)
  })
  it('returns null instead of a reassuring 0 % when no percentage is known', () => {
    expect(topHoldersShare([holder(null), holder(null)])).toBeNull()
    expect(topHoldersShare([])).toBeNull()
    expect(topHoldersShare([holder(Number.NaN)])).toBeNull()
  })
  it('only counts the first `count` holders', () => {
    const list = Array.from({ length: 12 }, () => holder(1))
    expect(topHoldersShare(list)).toBe(10)
    expect(topHoldersShare(list, 3)).toBe(3)
  })
})
