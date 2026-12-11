import { describe, expect, it } from 'vitest'

import { barkTokenRoute } from '@/features/barkley/util/barks-view'

const MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const OTHER = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'

describe('barkTokenRoute', () => {
  it('turns the deep link into the report route', () => {
    expect(barkTokenRoute(`barkley://token/${MINT}`, OTHER)).toBe(`/token/${MINT}`)
  })

  it('falls back to the bark’s own mint when the link is unreadable', () => {
    expect(barkTokenRoute('https://example.com/evil', MINT)).toBe(`/token/${MINT}`)
    expect(barkTokenRoute('', MINT)).toBe(`/token/${MINT}`)
  })

  it('leads nowhere when neither the link nor the mint is an address', () => {
    expect(barkTokenRoute('barkley://token/nope', 'nope')).toBeNull()
    expect(barkTokenRoute('barkley://wallet/' + MINT, '')).toBeNull()
  })
})
