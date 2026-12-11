// What the Alerts tab shows, worked out without any layout: which day a bark belongs to, the little sign
// on its logo, and the line at the foot. Pure, so the screen stays a screen (alerts_list.py, alerts_states.py).
import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { timeAgo } from '@/features/barkley/util/format'
import type { IconName } from '@/features/ui/generated/icons'

/** Only what the list needs from a bark; the rest of the inbox entry travels through untouched. */
export interface BarkLike {
  /** ISO timestamp from the server. */
  createdAt: string
  id: string
  kind: string
}

export interface AlertDay<T extends BarkLike> {
  items: T[]
  /** Local calendar day, e.g. `2026-12-11`: the sort key and the React key. */
  key: string
  label: string
}

/** An unreadable timestamp becomes the epoch: it sorts last instead of poisoning the comparison with NaN. */
function dateOf(iso: string): Date {
  const ms = Date.parse(iso)
  return new Date(Number.isNaN(ms) ? 0 : ms)
}

/** The day a timestamp falls on in the phone's own time zone. */
function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

/** "Today", "Yesterday", then the date. The year only when it is not this one, so "Dec 8" cannot mislead. */
function dayLabel(date: Date, today: Date): string {
  if (dayKey(date) === dayKey(today)) return 'Today'
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (dayKey(date) === dayKey(yesterday)) return 'Yesterday'
  const sameYear = date.getFullYear() === today.getFullYear()
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Newest day first, newest bark first inside a day. When it happened is what counts for a warning. */
export function groupAlertsByDay<T extends BarkLike>(barks: readonly T[], now: number = Date.now()): AlertDay<T>[] {
  const today = new Date(now)
  const days = new Map<string, AlertDay<T>>()
  const newestFirst = [...barks].sort((a, b) => dateOf(b.createdAt).getTime() - dateOf(a.createdAt).getTime())

  for (const bark of newestFirst) {
    const date = dateOf(bark.createdAt)
    const key = dayKey(date)
    const day = days.get(key)
    if (day) day.items.push(bark)
    else days.set(key, { items: [bark], key, label: dayLabel(date, today) })
  }
  // The map keeps its insertion order, which is the sorted one.
  return [...days.values()]
}

/** How the badge is coloured: by the verdict it reports, or ink when the bark does not say which. */
export type BadgeTone = RiskLevel | 'unknown'

export interface BarkBadge {
  icon: IconName
  tone: BadgeTone
}

const RISK_RANK: Record<RiskLevel, number> = { high: 2, low: 0, medium: 1 }

/**
 * The server builds a bark's id from the state change it describes (`proxy/src/barks-rules.ts`, `makeBark`),
 * so the direction of a verdict change can be read off it: `verdict_change:<mint>:medium>high`. The shape is
 * only documented for `rug_alert` (API.md), so an id that does not match exactly gets a neutral badge instead
 * of a guessed arrow — see request M in docs/API-REQUESTS.md.
 */
const VERDICT_CHANGE_ID = /^verdict_change:[^:]+:(low|medium|high)>(low|medium|high)$/
const NEW_TOKEN_ID = /^new_token:[^:]+:(low|medium|high)$/

const NEUTRAL: BarkBadge = { icon: 'unknown', tone: 'unknown' }

/** The sign at the logo's corner: what happened, and how bad it is. Red only where something really is wrong. */
export function barkBadge(bark: Pick<BarkLike, 'id' | 'kind'>): BarkBadge {
  if (bark.kind === 'rug_alert') return { icon: 'arrowDown', tone: 'high' }

  if (bark.kind === 'new_token') {
    const risk = NEW_TOKEN_ID.exec(bark.id)?.[1] as RiskLevel | undefined
    return { icon: 'plus', tone: risk ?? 'unknown' }
  }

  if (bark.kind === 'verdict_change') {
    const found = VERDICT_CHANGE_ID.exec(bark.id)
    if (!found) return NEUTRAL
    const before = found[1] as RiskLevel
    const after = found[2] as RiskLevel
    // Better is green whatever level it reached: the news is that it got better, not where it landed.
    return RISK_RANK[after] > RISK_RANK[before] ? { icon: 'arrowDown', tone: after } : { icon: 'arrowUp', tone: 'low' }
  }

  return NEUTRAL
}

export interface AlertsFoot {
  /** ISO timestamp of the last successful check, null when none has finished yet. */
  checkedAt: string | null
  now?: number
  /** Tokens actually sent to the server: wallet holdings ∪ favorites, deduplicated and capped. */
  watching: number
}

/** "Watching 17 tokens. Checked 2 min ago. Pull down to refresh." Never a number without its word. */
export function alertsFootText({ checkedAt, now = Date.now(), watching }: AlertsFoot): string {
  return [
    watching > 0 ? `Watching ${watching} ${watching === 1 ? 'token' : 'tokens'}.` : null,
    checkedAt ? `Checked ${timeAgo(checkedAt, now)}.` : null,
    'Pull down to refresh.',
  ]
    .filter((part) => part !== null)
    .join(' ')
}

/**
 * The ticker a bark's title starts with ("TRT landed in your wallet", "Bonk: liquidity crashed"), for the letter
 * circle of a token the app has never seen. The server writes the symbol first, or "A token" when it has none.
 */
export function titleSymbol(title: string): string | null {
  const first = title.trim().split(/[\s:]/)[0] ?? ''
  return first.length > 0 && first !== 'A' ? first : null
}
