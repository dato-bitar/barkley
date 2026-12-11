import { describe, expect, it } from 'vitest'

import type { Bark, RiskLevel, RiskReport } from '@/features/barkley/data-access/barkley-api'
import type { InboxBark, RecentCheck, WatchedToken } from '@/features/barkley/data-access/local-store'
import { alertSubtitle, homeWallet, leftColumn, walletAlerts, walletHeadline } from '@/features/barkley/util/home-view'
import type { WalletToken } from '@/features/barkley/util/wallet-view'

const NOW = Date.parse('2026-12-10T12:00:00Z')

function bark(over: Partial<InboxBark> & Pick<Bark, 'id' | 'mint'>): InboxBark {
  return {
    body: 'The creator minted 2B more tokens. Your share just got smaller.',
    createdAt: '2026-12-10T09:00:00Z',
    kind: 'verdict_change',
    read: false,
    title: 'PEPE2 is now High risk',
    url: `barkley://token/${over.mint}`,
    ...over,
  }
}

describe('walletHeadline', () => {
  const counts = (high: number, medium: number, low: number, unknown: number) => ({
    high,
    low,
    medium,
    total: high + medium + low + unknown,
    unknown,
  })

  it('leads with the number of High risk tokens', () => {
    expect(walletHeadline(counts(2, 1, 6, 3))).toEqual({ big: '2', text: 'of your 12 tokens are High risk' })
  })

  it('speaks in the singular for one', () => {
    expect(walletHeadline(counts(1, 0, 0, 0))).toEqual({ big: '1', text: 'of your 1 token is High risk' })
  })

  it('says all is fine only when every token has a Low verdict', () => {
    expect(walletHeadline(counts(0, 0, 12, 0))).toEqual({ big: null, text: 'All 12 of your tokens look fine' })
    expect(walletHeadline(counts(0, 3, 9, 0))).toEqual({ big: null, text: 'None of your 12 tokens is High risk' })
  })

  it('never calls tokens without data fine', () => {
    expect(walletHeadline(counts(0, 0, 9, 3))).toEqual({
      big: null,
      text: '9 of your 12 tokens look fine, 3 have no data',
    })
    expect(walletHeadline(counts(0, 0, 0, 5))).toEqual({ big: null, text: 'Barkley has no data on your 5 tokens yet' })
    expect(walletHeadline(counts(0, 0, 0, 1))).toEqual({ big: null, text: 'Barkley has no data on your token yet' })
  })

  it('handles an empty wallet', () => {
    expect(walletHeadline(counts(0, 0, 0, 0))).toEqual({ big: null, text: 'Your wallet holds no tokens' })
  })
})

describe('walletAlerts', () => {
  const held = ['A', 'B', 'C', 'D']

  it('keeps unread warnings about held tokens, newest first', () => {
    const inbox = [
      bark({ createdAt: '2026-12-10T08:00:00Z', id: '1', mint: 'A' }),
      bark({ createdAt: '2026-12-10T10:00:00Z', id: '2', mint: 'B' }),
      bark({ id: '3', mint: 'X' }),
      bark({ id: '4', mint: 'C', read: true }),
      bark({ id: '5', kind: 'new_token', mint: 'D' }),
    ]
    expect(walletAlerts(inbox, held).map((item) => item.id)).toEqual(['2', '1'])
  })

  it('shows one warning per token, the newest', () => {
    const inbox = [
      bark({ createdAt: '2026-12-10T08:00:00Z', id: 'old', mint: 'A' }),
      bark({ createdAt: '2026-12-10T11:00:00Z', id: 'new', kind: 'rug_alert', mint: 'A' }),
    ]
    expect(walletAlerts(inbox, held).map((item) => item.id)).toEqual(['new'])
  })

  it('stops at three', () => {
    const inbox = ['A', 'B', 'C', 'D'].map((mint, k) => bark({ id: mint, mint, createdAt: `2026-12-10T0${k}:00:00Z` }))
    expect(walletAlerts(inbox, held)).toHaveLength(3)
  })
})

describe('alertSubtitle', () => {
  it('says what happened in one sentence and when', () => {
    expect(alertSubtitle(bark({ id: '1', mint: 'A' }), NOW)).toBe('The creator minted 2B more tokens, 3 h ago')
  })

  it('falls back to the title when the body is empty', () => {
    expect(alertSubtitle(bark({ body: ' ', id: '1', mint: 'A' }), NOW)).toBe('PEPE2 is now High risk, 3 h ago')
  })
})

describe('leftColumn', () => {
  const fav = (mint: string): WatchedToken => ({
    addedAt: '2026-12-10T09:00:00Z',
    changed: false,
    imageUrl: null,
    lastRisk: 'low',
    lastScore: 80,
    mint,
    name: mint,
    symbol: mint,
  })
  const recent = (mint: string): RecentCheck => ({
    checkedAt: '2026-12-10T09:00:00Z',
    imageUrl: null,
    mint,
    name: mint,
    risk: 'high',
    score: 20,
    symbol: mint,
  })

  it('prefers favorites, three at most', () => {
    const column = leftColumn(['A', 'B', 'C', 'D'].map(fav), [recent('R')])
    expect(column?.title).toBe('Favorites')
    expect(column?.items.map((item) => item.mint)).toEqual(['A', 'B', 'C'])
  })

  it('falls back to recently checked', () => {
    const column = leftColumn([], [recent('R')])
    expect(column?.title).toBe('Recently checked')
    expect(column?.items[0]).toMatchObject({ mint: 'R', risk: 'high' })
  })

  it('is empty for a brand-new user', () => {
    expect(leftColumn([], [])).toBeNull()
  })
})

/** A held token: a verdict (or null for "CoinGecko has no data") and what it is worth. */
function token(mint: string, risk: RiskLevel | null, valueUsd: number | null): WalletToken {
  return {
    amount: 1,
    item: risk
      ? { error: null, mint, report: { risk } as RiskReport }
      : { error: 'No CoinGecko data', mint, report: null },
    mint,
    valueUsd,
    verdict: risk ?? 'unknown',
  }
}

describe('homeWallet', () => {
  it('leaves airdrop junk out of the sentence, as the wallet page does', () => {
    const tokens = [token('a', 'low', 120), token('b', 'high', 0.01), token('c', null, null), token('d', 'high', null)]
    expect(homeWallet(tokens).headline).toEqual({ big: null, text: 'Your one token looks fine' })
  })

  it('still counts a High risk token that holds real money', () => {
    const summary = homeWallet([token('a', 'high', 50), token('b', 'low', 10), token('c', 'high', 0.2)])
    expect(summary.headline).toEqual({ big: '1', text: 'of your 2 tokens is High risk' })
    expect(summary.counts).toEqual({ high: 1, low: 1, medium: 0, unknown: 0 })
    expect(summary.junk).toBe(1)
  })

  it('says so when the wallet holds nothing but junk', () => {
    expect(homeWallet([token('a', 'high', 0), token('b', null, null)]).headline).toEqual({
      big: null,
      text: 'No real tokens, only airdrop junk',
    })
  })

  it('watches every token except the junk', () => {
    const failed: WalletToken = { ...token('e', null, null), item: { error: 'timeout', mint: 'e', report: null } }
    expect(homeWallet([token('a', 'medium', 5), token('b', 'high', 0), failed]).watched).toEqual(['a', 'e'])
  })
})
