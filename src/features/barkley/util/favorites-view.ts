// What the Favorites page shows, worked out without any layout: which group a starred token belongs to,
// and the line under its ticker. Nothing is fetched here, so every word comes out of what was stored at
// the last check (local-store.ts, `WatchedToken`).
import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import type { WatchedToken } from '@/features/barkley/data-access/local-store'

/** Worst first, like every other list of verdicts in the app. */
const LEVELS: readonly RiskLevel[] = ['high', 'medium', 'low']

export interface FavoriteGroup {
  items: WatchedToken[]
  level: RiskLevel
}

/** An unreadable timestamp sorts last instead of poisoning the comparison with NaN. */
function addedMs(item: WatchedToken): number {
  const ms = Date.parse(item.addedAt)
  return Number.isNaN(ms) ? 0 : ms
}

/** One group per level that holds tokens, newest star first inside it. A level without tokens is left out. */
export function groupFavorites(list: readonly WatchedToken[]): FavoriteGroup[] {
  return LEVELS.map((level) => ({
    items: list.filter((item) => item.lastRisk === level).sort((a, b) => addedMs(b) - addedMs(a)),
    level,
  })).filter((group) => group.items.length > 0)
}

/** The one thing worth saying over the name: the verdict you starred has moved since you last looked. */
export const VERDICT_CHANGED = 'Verdict changed. Tap to see why.'

export interface FavoriteLine {
  /** True for the changed verdict: it is news, so it is written in ink and not in grey. */
  changed: boolean
  text: string
}

/**
 * The muted line under the ticker: what the token is called. A verdict that moved takes the line instead,
 * because that is the reason to open the token again. Nothing at all when the name only repeats the ticker.
 */
export function favoriteLine(item: Pick<WatchedToken, 'changed' | 'name'>, title: string): FavoriteLine | null {
  if (item.changed) return { changed: true, text: VERDICT_CHANGED }
  const name = item.name?.trim() ?? ''
  if (name.length === 0 || name.toLowerCase() === title.toLowerCase()) return null
  return { changed: false, text: name }
}
