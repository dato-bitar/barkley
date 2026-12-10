import { describe, expect, it } from 'vitest'

import {
  ageText,
  clockTime,
  formatCount,
  formatPrice,
  redFlagText,
  scoreEvidence,
  tickerIfDifferent,
  timeAgo,
} from '@/features/barkley/util/format'

const NOW = Date.parse('2026-12-10T12:00:00Z')

describe('ageText', () => {
  it('names hours, days, months and years', () => {
    expect(ageText('2026-12-10T11:30:00Z', NOW)).toBe('Less than an hour old')
    expect(ageText('2026-12-09T03:00:00Z', NOW)).toBe('33 hours old')
    expect(ageText('2026-12-07T12:00:00Z', NOW)).toBe('3 days old')
    expect(ageText('2026-06-10T12:00:00Z', NOW)).toBe('6 months old')
    expect(ageText('2023-01-05T08:16:55Z', NOW)).toBe('3 years old')
  })
  it('returns null for missing or future dates', () => {
    expect(ageText(null, NOW)).toBeNull()
    expect(ageText('2027-01-01T00:00:00Z', NOW)).toBeNull()
    expect(ageText('not a date', NOW)).toBeNull()
  })
})

describe('formatCount', () => {
  it('keeps small numbers exact and shortens large ones', () => {
    expect(formatCount(1204)).toBe('1,204')
    expect(formatCount(742_310)).toBe('742K')
    expect(formatCount(1_000_000)).toBe('1M')
    expect(formatCount(1_250_000)).toBe('1.3M')
    expect(formatCount(null)).toBe('–')
  })
})

describe('timeAgo', () => {
  it('counts minutes, hours and days', () => {
    expect(timeAgo('2026-12-10T11:59:40Z', NOW)).toBe('just now')
    expect(timeAgo('2026-12-10T11:58:00Z', NOW)).toBe('2 min ago')
    expect(timeAgo('2026-12-10T09:00:00Z', NOW)).toBe('3 h ago')
    expect(timeAgo('2026-12-07T12:00:00Z', NOW)).toBe('3 days ago')
  })
  it('stays readable when the timestamp is not a date', () => {
    expect(timeAgo('', NOW)).toBe('recently')
    expect(timeAgo('not a date', NOW)).toBe('recently')
  })
})

describe('clockTime', () => {
  it('reads as hours and minutes', () => {
    expect(clockTime('2026-12-10T12:00:00Z')).toMatch(/^\d{2}:\d{2}$/)
  })
  it('shows a dash when the timestamp is not a date', () => {
    expect(clockTime('')).toBe('–')
    expect(clockTime('not a date')).toBe('–')
  })
})

describe('formatPrice', () => {
  it('shows two decimals from a dollar up', () => {
    expect(formatPrice(1234.5678)).toBe('$1,234.57')
    expect(formatPrice(1)).toBe('$1')
    expect(formatPrice(null)).toBe('–')
  })
  it('shows four significant digits below a dollar', () => {
    expect(formatPrice(0.5)).toBe('$0.5000')
    expect(formatPrice(0.001234)).toBe('$0.001234')
  })
  it('writes tiny memecoin prices out instead of using scientific notation', () => {
    expect(formatPrice(0.0000001894)).toBe('$0.0000001894')
    expect(formatPrice(1.894e-7)).toBe('$0.0000001894')
    expect(formatPrice(0.00001234)).toBe('$0.00001234')
    expect(formatPrice(1e-12)).toBe('$0.000000000001')
  })
  it('never contains an exponent', () => {
    for (const value of [1e-3, 1e-5, 1e-7, 1e-9, 1.2345e-8, 9.999e-5]) {
      expect(formatPrice(value)).not.toContain('e')
    }
  })
})

describe('scoreEvidence', () => {
  it('shows the score when it supports the verdict', () => {
    expect(scoreEvidence('low', 89)).toBe('89 of 100')
    expect(scoreEvidence('medium', 58)).toBe('58 of 100')
    expect(scoreEvidence('high', 23)).toBe('23 of 100')
  })
  it('hides a reassuring score on a forced High risk', () => {
    expect(scoreEvidence('high', 78)).toBeNull()
    expect(scoreEvidence('high', 45)).toBeNull()
  })
  it('counts red flags in words', () => {
    expect(redFlagText(1)).toBe('1 red flag')
    expect(redFlagText(3)).toBe('3 red flags')
  })
})

describe('tickerIfDifferent', () => {
  it('drops a ticker that repeats the name', () => {
    expect(tickerIfDifferent('Bonk', 'Bonk')).toBeNull()
    expect(tickerIfDifferent('Bonk', 'BONK')).toBeNull()
    expect(tickerIfDifferent('Jupiter', 'JUP')).toBe('JUP')
    expect(tickerIfDifferent(null, 'JUP')).toBe('JUP')
    expect(tickerIfDifferent('Jupiter', null)).toBeNull()
  })
})
