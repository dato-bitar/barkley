import { describe, expect, it } from 'vitest'

import { radarFootText, radarOrder, radarRowText } from '@/features/barkley/util/radar-text'

const NOW = Date.parse('2026-12-10T12:00:00Z')

const BASE = {
  name: 'Trust Rocket',
  poolCreatedAt: '2026-12-10T11:58:00Z',
  symbol: 'TRT',
  topReason: null,
}

const REASON = {
  detail: 'Only $2 in its trading pools. Selling may be nearly impossible.',
  label: 'Money in the trading pools',
}

describe('radarRowText', () => {
  it('says the finding, not the name of the check', () => {
    const text = radarRowText({ ...BASE, poolCreatedAt: null, topReason: REASON }, 'trending', NOW)
    expect(text).toEqual({ subtitle: 'Only $2 in its trading pools', title: 'TRT' })
  })

  it('adds how old a new token is as its own sentence', () => {
    const text = radarRowText({ ...BASE, topReason: REASON }, 'new', NOW)
    expect(text.subtitle).toBe('Only $2 in its trading pools. 2 min ago')
  })

  it('keeps the age beside a finding that leaves room for it', () => {
    const detail = 'The 10 largest wallets hold 94% of the supply. One sale could empty the pool.'
    const text = radarRowText({ ...BASE, topReason: { detail, label: 'Who owns it' } }, 'new', NOW)
    expect(text.subtitle).toBe('The 10 largest wallets hold 94% of the supply. 2 min ago')
  })

  it('leaves the age off when the finding already fills both lines', () => {
    const detail = 'Trading started 4 minutes ago and the pool has been drained twice. Nobody could sell.'
    const text = radarRowText({ ...BASE, topReason: { detail, label: 'Money in the trading pools' } }, 'new', NOW)
    expect(text.subtitle).toBe('Trading started 4 minutes ago and the pool has been drained twice')
  })

  it('never shows the age on the trending list', () => {
    expect(radarRowText(BASE, 'trending', NOW).subtitle).toBe('Trust Rocket')
  })

  it('takes the name as the muted line when there is no reason', () => {
    expect(radarRowText({ ...BASE, poolCreatedAt: null }, 'new', NOW).subtitle).toBe('Trust Rocket')
  })

  it('skips a name that only repeats the ticker', () => {
    const text = radarRowText({ ...BASE, name: 'trt', poolCreatedAt: null }, 'trending', NOW)
    expect(text).toEqual({ subtitle: undefined, title: 'TRT' })
  })

  it('starts the age like the sentence it is', () => {
    const text = radarRowText({ ...BASE, poolCreatedAt: '2026-12-10T11:59:50Z', topReason: REASON }, 'new', NOW)
    expect(text.subtitle).toBe('Only $2 in its trading pools. Just now')
  })

  it('treats a reason without words as no reason', () => {
    const text = radarRowText({ ...BASE, topReason: { detail: '  ', label: 'Trading since' } }, 'new', NOW)
    expect(text.subtitle).toBe('Trust Rocket. 2 min ago')
  })

  it('falls back to the name, then to a word that is not a blank row', () => {
    expect(radarRowText({ ...BASE, symbol: null, poolCreatedAt: null }, 'new', NOW).title).toBe('Trust Rocket')
    const bare = { name: null, poolCreatedAt: null, symbol: null, topReason: null }
    expect(radarRowText(bare, 'new', NOW)).toEqual({ subtitle: undefined, title: 'Unknown token' })
  })
})

describe('radarOrder', () => {
  const items = [
    { poolCreatedAt: '2026-12-10T10:00:00Z' },
    { poolCreatedAt: 'not a date' },
    { poolCreatedAt: '2026-12-10T11:00:00Z' },
  ]

  it('puts the newest token first on the new list', () => {
    expect(radarOrder(items, 'new').map((item) => item.poolCreatedAt)).toEqual([
      '2026-12-10T11:00:00Z',
      '2026-12-10T10:00:00Z',
      'not a date',
    ])
  })

  it('keeps the server ranking for trending', () => {
    expect(radarOrder(items, 'trending')).toEqual(items)
  })

  it('never hands back the array it was given', () => {
    expect(radarOrder(items, 'trending')).not.toBe(items)
  })
})

describe('radarFootText', () => {
  it('counts what came back and says how to refresh', () => {
    expect(radarFootText({ count: 15, now: NOW, updatedAt: '2026-12-10T11:59:40Z' })).toBe(
      '15 tokens. Checked just now. Pull down to refresh.',
    )
    expect(radarFootText({ count: 1, now: NOW, updatedAt: '2026-12-10T11:30:00Z' })).toBe(
      '1 token. Checked 30 min ago. Pull down to refresh.',
    )
  })

  it('stays readable when the timestamp cannot be read', () => {
    expect(radarFootText({ count: 6, now: NOW, updatedAt: 'nope' })).toBe(
      '6 tokens. Checked recently. Pull down to refresh.',
    )
  })
})
