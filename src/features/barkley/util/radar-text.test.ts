import { describe, expect, it } from 'vitest'

import { radarCountText, radarSubtitle, radarUpdatedText, skippedText } from '@/features/barkley/util/radar-text'

const NOW = Date.parse('2026-12-10T12:00:00Z')

describe('radarCountText', () => {
  it('uses the length that came back, not a fixed 20', () => {
    expect(radarCountText(3, 6)).toBe('3 of 6')
    expect(radarCountText(0, 15)).toBe('0 of 15')
  })
})

describe('radarSubtitle', () => {
  const base = { impersonationChecked: false, poolCreatedAt: '2026-12-10T09:00:00Z', topReason: null }

  it('says the reason in one sentence, not the name of the check', () => {
    const topReason = {
      detail: 'Only $2 in its trading pools. Selling may be nearly impossible.',
      label: 'Money in the trading pools',
    }
    expect(radarSubtitle({ ...base, topReason }, NOW)).toBe('Only $2 in its trading pools')
  })

  it('falls back to the age when there is no reason', () => {
    expect(radarSubtitle(base, NOW)).toBe('3 hours old')
  })

  it('falls back to the age when the reason has no words', () => {
    expect(radarSubtitle({ ...base, topReason: { detail: '  ', label: 'Trading since' } }, NOW)).toBe('3 hours old')
  })

  it('still says something when nothing is known', () => {
    expect(radarSubtitle({ impersonationChecked: true, poolCreatedAt: null, topReason: null }, NOW)).toBe(
      'No details reported',
    )
  })
})

describe('skippedText', () => {
  it('counts in words and stays quiet at zero', () => {
    expect(skippedText(0)).toBeNull()
    expect(skippedText(-2)).toBeNull()
    expect(skippedText(1)).toBe('1 token skipped (no data)')
    expect(skippedText(4)).toBe('4 tokens skipped (no data)')
  })
})

describe('radarUpdatedText', () => {
  it('names when the list was built', () => {
    expect(radarUpdatedText('2026-12-10T11:58:00Z', NOW)).toBe('Updated 2 min ago')
    expect(radarUpdatedText('not a date', NOW)).toBe('Updated recently')
  })
})
