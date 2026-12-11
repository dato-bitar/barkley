import { describe, expect, it } from 'vitest'

import { alertsFootText, barkBadge, groupAlertsByDay, titleSymbol } from '@/features/barkley/util/alerts-view'

const MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

/** A local timestamp, so the test asks the same question the phone does (device time zone). */
function local(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return new Date(year, month - 1, day, hour, minute).toISOString()
}

function bark(createdAt: string, id = `verdict_change:${MINT}:medium>high`) {
  return { createdAt, id, kind: id.split(':')[0] }
}

describe('groupAlertsByDay', () => {
  const now = new Date(2026, 11, 11, 15, 0).getTime() // 11 December 2026, local

  it('names today, yesterday and the days before them', () => {
    const days = groupAlertsByDay(
      [bark(local(2026, 12, 11, 14, 2)), bark(local(2026, 12, 10, 21, 15)), bark(local(2026, 12, 8, 9, 30))],
      now,
    )
    expect(days.map((day) => day.label)).toEqual(['Today', 'Yesterday', 'Dec 8'])
    expect(days.map((day) => day.key)).toEqual(['2026-12-11', '2026-12-10', '2026-12-08'])
  })

  it('adds the year when the bark is not from this one', () => {
    expect(groupAlertsByDay([bark(local(2025, 12, 8))], now)[0].label).toBe('Dec 8, 2025')
  })

  it('keeps the newest day and the newest bark of a day first', () => {
    const days = groupAlertsByDay(
      [bark(local(2026, 12, 10, 9, 0)), bark(local(2026, 12, 11, 8, 0)), bark(local(2026, 12, 11, 14, 0))],
      now,
    )
    expect(days.map((day) => day.items.map((item) => item.createdAt))).toEqual([
      [local(2026, 12, 11, 14, 0), local(2026, 12, 11, 8, 0)],
      [local(2026, 12, 10, 9, 0)],
    ])
  })

  it('sorts a timestamp it cannot read last instead of dropping the bark', () => {
    const days = groupAlertsByDay([bark('not a date'), bark(local(2026, 12, 11))], now)
    expect(days).toHaveLength(2)
    expect(days[0].label).toBe('Today')
    expect(days[1].items[0].createdAt).toBe('not a date')
  })

  it('has no groups without barks', () => {
    expect(groupAlertsByDay([], now)).toEqual([])
  })
})

describe('barkBadge', () => {
  it('points down in red for a rug alert', () => {
    expect(barkBadge({ id: `rug_alert:${MINT}:31p1W777:186697`, kind: 'rug_alert' })).toEqual({
      icon: 'arrowDown',
      tone: 'high',
    })
  })

  it('points down in the colour of the level a verdict fell to', () => {
    expect(barkBadge({ id: `verdict_change:${MINT}:medium>high`, kind: 'verdict_change' })).toEqual({
      icon: 'arrowDown',
      tone: 'high',
    })
    expect(barkBadge({ id: `verdict_change:${MINT}:low>medium`, kind: 'verdict_change' })).toEqual({
      icon: 'arrowDown',
      tone: 'medium',
    })
  })

  it('points up in green when a verdict got better, whatever level it reached', () => {
    expect(barkBadge({ id: `verdict_change:${MINT}:high>medium`, kind: 'verdict_change' })).toEqual({
      icon: 'arrowUp',
      tone: 'low',
    })
    expect(barkBadge({ id: `verdict_change:${MINT}:high>low`, kind: 'verdict_change' })).toEqual({
      icon: 'arrowUp',
      tone: 'low',
    })
  })

  it('marks a new token with a plus in the colour of its verdict', () => {
    expect(barkBadge({ id: `new_token:${MINT}:high`, kind: 'new_token' })).toEqual({ icon: 'plus', tone: 'high' })
    expect(barkBadge({ id: `new_token:${MINT}:medium`, kind: 'new_token' })).toEqual({ icon: 'plus', tone: 'medium' })
  })

  it('stays neutral when the id does not say what changed', () => {
    expect(barkBadge({ id: 'verdict_change:only:two:parts', kind: 'verdict_change' })).toEqual({
      icon: 'unknown',
      tone: 'unknown',
    })
    expect(barkBadge({ id: `verdict_change:${MINT}:medium>medium`, kind: 'verdict_change' })).toEqual({
      icon: 'arrowUp',
      tone: 'low',
    })
    expect(barkBadge({ id: 'something_new:x:y', kind: 'something_new' })).toEqual({
      icon: 'unknown',
      tone: 'unknown',
    })
  })

  it('keeps the plus but drops the colour when a new token carries no level', () => {
    expect(barkBadge({ id: `new_token:${MINT}`, kind: 'new_token' })).toEqual({ icon: 'plus', tone: 'unknown' })
  })
})

describe('alertsFootText', () => {
  const now = Date.parse('2026-12-11T15:00:00.000Z')

  it('says how many tokens are watched and when they were checked', () => {
    expect(alertsFootText({ checkedAt: '2026-12-11T14:58:00.000Z', now, watching: 17 })).toBe(
      'Watching 17 tokens. Checked 2 min ago. Pull down to refresh.',
    )
  })

  it('writes one token in the singular', () => {
    expect(alertsFootText({ checkedAt: null, now, watching: 1 })).toBe('Watching 1 token. Pull down to refresh.')
  })

  it('leaves the count out when there is nothing to watch', () => {
    expect(alertsFootText({ checkedAt: null, now, watching: 0 })).toBe('Pull down to refresh.')
  })
})

describe('titleSymbol', () => {
  it('takes the ticker the server puts first', () => {
    expect(titleSymbol('TRT landed in your wallet')).toBe('TRT')
    expect(titleSymbol('Bonk: liquidity crashed')).toBe('Bonk')
  })
  it('gives nothing when the server had no symbol', () => {
    expect(titleSymbol('A token landed in your wallet')).toBeNull()
  })
})
