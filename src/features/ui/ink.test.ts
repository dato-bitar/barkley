import { describe, expect, it } from 'vitest'

import { boxedTextInset, inkInset, visibleGap } from '@/features/ui/ink'

describe('inkInset', () => {
  it('leaves about 5 empty around a caption', () => {
    expect(inkInset('caption')).toEqual({ above: 5, below: 5 })
  })

  it('grows with the type size', () => {
    expect(inkInset('verdictCard')).toEqual({ above: 8, below: 8 })
    expect(inkInset('tokenName')).toEqual({ above: 6, below: 6 })
  })

  it('reads the mono font for the address', () => {
    // Atkinson Mono is taller than Gabarito, so its 12.5 line has barely any leading left.
    expect(inkInset('address')).toEqual({ above: 4, below: 4 })
  })
})

describe('visibleGap', () => {
  it('takes the empty room off both sides', () => {
    expect(visibleGap(32, 5, 5)).toBe(22)
  })

  it('is the plain gap between two things without text at the edge', () => {
    expect(visibleGap(12)).toBe(12)
  })

  it('may be negative when the two line boxes already carry the gap', () => {
    expect(visibleGap(12, 5, 15)).toBe(-8)
  })
})

describe('boxedTextInset', () => {
  it('adds the room a tall box leaves around its line', () => {
    // A text button is 48 high and its line 22: 13 on each side, plus the line's own 5.
    expect(boxedTextInset('button', 48)).toEqual({ above: 18, below: 18 })
  })
})
