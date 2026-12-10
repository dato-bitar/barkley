// Which route a navigator currently shows. The dock asks this so it can stay away from the welcome page.

export interface RouteStateLike {
  index?: number
  routes?: readonly { name: string }[]
}

/** The name of the focused route, or null when there is no state to read yet. */
export function focusedRouteName(state: RouteStateLike | undefined | null): string | null {
  if (!state?.routes || state.routes.length === 0) return null
  const at = typeof state.index === 'number' && state.index >= 0 ? state.index : 0
  return state.routes[at]?.name ?? null
}

/** True while the navigator shows one of the named routes — the dock hides on those. */
export function isRouteFocused(state: RouteStateLike | undefined | null, names: readonly string[]): boolean {
  const name = focusedRouteName(state)
  return name !== null && names.includes(name)
}
