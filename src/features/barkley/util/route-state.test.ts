import { describe, expect, it } from 'vitest'

import { focusedRouteName, isRouteFocused } from '@/features/barkley/util/route-state'

describe('focusedRouteName', () => {
  it('reads the route at the current index', () => {
    expect(focusedRouteName({ index: 1, routes: [{ name: '(check)' }, { name: 'welcome' }] })).toBe('welcome')
  })

  it('treats a missing or negative index as the first route', () => {
    expect(focusedRouteName({ routes: [{ name: '(check)' }] })).toBe('(check)')
    expect(focusedRouteName({ index: -1, routes: [{ name: '(check)' }] })).toBe('(check)')
  })

  it('has no answer without routes', () => {
    expect(focusedRouteName(undefined)).toBeNull()
    expect(focusedRouteName(null)).toBeNull()
    expect(focusedRouteName({ index: 0, routes: [] })).toBeNull()
  })

  it('has no answer when the index points past the list', () => {
    expect(focusedRouteName({ index: 4, routes: [{ name: '(check)' }] })).toBeNull()
  })
})

describe('isRouteFocused', () => {
  const state = { index: 1, routes: [{ name: '(check)' }, { name: 'welcome' }] }

  it('answers for the routes that hide the dock', () => {
    expect(isRouteFocused(state, ['welcome'])).toBe(true)
    expect(isRouteFocused(state, ['profile'])).toBe(false)
    expect(isRouteFocused(undefined, ['welcome'])).toBe(false)
  })
})
