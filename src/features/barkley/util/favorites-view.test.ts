import { describe, expect, it } from 'vitest'

import type { WatchedToken } from '@/features/barkley/data-access/local-store'
import { favoriteLine, groupFavorites, VERDICT_CHANGED } from '@/features/barkley/util/favorites-view'

function token(partial: Partial<WatchedToken> & Pick<WatchedToken, 'mint'>): WatchedToken {
  return {
    addedAt: '2026-12-10T10:00:00Z',
    changed: false,
    imageUrl: null,
    lastRisk: 'low',
    lastScore: 80,
    name: null,
    symbol: null,
    ...partial,
  }
}

describe('groupFavorites', () => {
  it('groups worst first and leaves out the levels nobody starred', () => {
    const groups = groupFavorites([
      token({ lastRisk: 'low', mint: 'a' }),
      token({ lastRisk: 'high', mint: 'b' }),
      token({ lastRisk: 'low', mint: 'c' }),
    ])
    expect(groups.map((group) => [group.level, group.items.length])).toEqual([
      ['high', 1],
      ['low', 2],
    ])
  })

  it('puts the newest star first inside a group', () => {
    const groups = groupFavorites([
      token({ addedAt: '2026-12-09T10:00:00Z', mint: 'old' }),
      token({ addedAt: 'not a date', mint: 'broken' }),
      token({ addedAt: '2026-12-10T10:00:00Z', mint: 'new' }),
    ])
    expect(groups[0].items.map((item) => item.mint)).toEqual(['new', 'old', 'broken'])
  })

  it('has nothing to group when nothing is starred', () => {
    expect(groupFavorites([])).toEqual([])
  })
})

describe('favoriteLine', () => {
  it('says the verdict moved, and marks that line as news', () => {
    expect(favoriteLine({ changed: true, name: 'Trust Rocket' }, 'TRT')).toEqual({
      changed: true,
      text: VERDICT_CHANGED,
    })
  })

  it('names the token while nothing has moved', () => {
    expect(favoriteLine({ changed: false, name: 'Trust Rocket' }, 'TRT')).toEqual({
      changed: false,
      text: 'Trust Rocket',
    })
  })

  it('stays quiet when the name only repeats the ticker', () => {
    expect(favoriteLine({ changed: false, name: ' bonk ' }, 'BONK')).toBeNull()
    expect(favoriteLine({ changed: false, name: null }, 'BONK')).toBeNull()
  })
})
