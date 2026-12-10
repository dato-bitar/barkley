import { describe, expect, it } from 'vitest'

import { safeHttpsUrl, urlHostname } from '@/features/barkley/util/safe-url'

describe('safeHttpsUrl', () => {
  it('keeps an https link unchanged', () => {
    expect(safeHttpsUrl('https://jup.ag/swap/SOL-BONK')).toBe('https://jup.ag/swap/SOL-BONK')
    expect(safeHttpsUrl('https://t.me/bonk?x=1#y')).toBe('https://t.me/bonk?x=1#y')
  })
  it('drops every other scheme', () => {
    expect(safeHttpsUrl('http://example.com')).toBeNull()
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull()
    expect(safeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(safeHttpsUrl('barkley://token/abc')).toBeNull()
    expect(safeHttpsUrl('file:///etc/passwd')).toBeNull()
  })
  it('drops missing or unparseable input', () => {
    expect(safeHttpsUrl(null)).toBeNull()
    expect(safeHttpsUrl('')).toBeNull()
    expect(safeHttpsUrl('not a url')).toBeNull()
    expect(safeHttpsUrl('//example.com')).toBeNull()
  })
})

describe('urlHostname', () => {
  it('names the host a link opens', () => {
    expect(urlHostname('https://jup.ag/swap/SOL-BONK')).toBe('jup.ag')
    expect(urlHostname('https://www.coingecko.com/en/coins/bonk')).toBe('www.coingecko.com')
  })
  it('returns null when there is no host', () => {
    expect(urlHostname('not a url')).toBeNull()
  })
})
