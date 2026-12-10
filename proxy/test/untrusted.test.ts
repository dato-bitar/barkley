import { describe, expect, it } from 'vitest'

import { cleanText, MAX_NAME, safeImageUrl } from '../src/risk/untrusted'

describe('cleanText (security audit #5)', () => {
  it('removes bidi overrides, zero-width and control characters', () => {
    expect(cleanText('B‮knob‬', 64)).toBe('Bknob')
    expect(cleanText('Bo​nk\u0007', 64)).toBe('Bonk')
    expect(cleanText('Line\nbreak here', 64)).toBe('Linebreakhere')
  })

  it('collapses whitespace and caps the length', () => {
    expect(cleanText('  big    dog  ', 64)).toBe('big dog')
    const long = cleanText('x'.repeat(500), MAX_NAME)
    expect(long?.length).toBe(MAX_NAME)
    expect(long?.endsWith('…')).toBe(true)
  })

  it('keeps emoji and non-Latin scripts', () => {
    expect(cleanText('Doge 🐶 ドージ', 64)).toBe('Doge 🐶 ドージ')
  })

  it('never cuts an emoji in half when shortening (final review)', () => {
    const shortened = cleanText('🐶'.repeat(40), 16) ?? ''
    expect(Array.from(shortened)).toHaveLength(16)
    // encodeURIComponent throws on a half emoji (lone surrogate).
    expect(() => encodeURIComponent(shortened)).not.toThrow()
  })

  it('returns null for empty or non-string input', () => {
    expect(cleanText('​​', 64)).toBeNull()
    expect(cleanText(null, 64)).toBeNull()
    expect(cleanText(undefined, 64)).toBeNull()
  })
})

describe('safeImageUrl (security audit #6)', () => {
  it.each([
    ['https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587', true],
    ['https://assets.geckoterminal.com/gjek258d7z54n3ogiel2rrisb3d5', true],
    ['http://coin-images.coingecko.com/x.png', false],
    ['https://tracker.evil.example/pixel.png', false],
    ['https://coin-images.coingecko.com.evil.example/x.png', false],
    ['https://user:pw@coin-images.coingecko.com/x.png', false],
    ['https://coin-images.coingecko.com\\@evil.example/x.png', false],
    ['https://assets.geckoterminal.com/images/missing.png', false],
    ['javascript:alert(1)', false],
  ])('%s → allowed: %s', (url, allowed) => {
    expect(safeImageUrl(url) !== null).toBe(allowed)
  })
})
