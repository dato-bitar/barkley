import { describe, expect, it } from 'vitest'

import { barkLook, barksCheckText, barkTokenRoute } from '@/features/barkley/util/barks-view'

const MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const OTHER = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'

describe('barkLook', () => {
  it('gives every kind its own sign', () => {
    expect(barkLook('rug_alert')).toEqual({ icon: 'high', variant: 'bad' })
    expect(barkLook('new_token')).toEqual({ icon: 'mid', variant: 'warn' })
    expect(barkLook('verdict_change')).toEqual({ icon: 'unknown', variant: 'neutral' })
  })

  it('falls back for a kind it does not know', () => {
    expect(barkLook('something_new')).toEqual({ icon: 'unknown', variant: 'neutral' })
  })
})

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

describe('barksCheckText', () => {
  it('says there is nothing to check', () => {
    expect(barksCheckText({ barks: [], checked: 0, failed: [] })).toBe(
      'Nothing to check yet. Star a token and Barkley will keep an eye on it.',
    )
  })

  it('reports a quiet check with the number of tokens', () => {
    expect(barksCheckText({ barks: [], checked: 1, failed: [] })).toBe('Checked 1 token. Nothing new.')
    expect(barksCheckText({ barks: [], checked: 5, failed: [] })).toBe('Checked 5 tokens. Nothing new.')
  })

  it('counts new barks and the tokens that failed', () => {
    expect(barksCheckText({ barks: [{}], checked: 5, failed: [] })).toBe('1 new bark.')
    expect(barksCheckText({ barks: [{}, {}], checked: 5, failed: [MINT] })).toBe(
      '2 new barks. 1 token could not be checked.',
    )
    expect(barksCheckText({ barks: [], checked: 5, failed: [MINT, OTHER] })).toBe(
      'Checked 5 tokens. Nothing new. 2 tokens could not be checked.',
    )
  })
})
