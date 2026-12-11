import { describe, expect, it } from 'vitest'

import { guardLine, stepAfterConnect } from '@/features/barkley/util/onboarding-view'

describe('stepAfterConnect', () => {
  it('asks for alerts while they are off', () => {
    expect(stepAfterConnect('denied')).toBe('alerts')
  })

  it('skips the question when alerts are on already, or cannot be read', () => {
    expect(stepAfterConnect('granted')).toBe('guard')
    expect(stepAfterConnect('unknown')).toBe('guard')
  })
})

describe('guardLine', () => {
  it('counts every token it sniffed', () => {
    expect(guardLine({ held: 12, truncated: false })).toBe('I sniffed all 12 tokens in your wallet.')
  })

  it('says "the one token" for a single token', () => {
    expect(guardLine({ held: 1, truncated: false })).toBe('I sniffed the one token in your wallet.')
  })

  it('does not claim "all" when the wallet holds more than Barkley checks', () => {
    expect(guardLine({ held: 20, truncated: true })).toBe('I sniffed the first 20 tokens in your wallet.')
  })

  it('promises to watch an empty wallet', () => {
    expect(guardLine({ held: 0, truncated: false })).toBe('Nothing in your wallet yet. I will watch what arrives.')
  })
})
