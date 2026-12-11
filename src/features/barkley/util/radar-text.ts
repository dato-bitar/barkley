// Words and order for the radar page, worked out without any layout. Every count comes out of the data:
// the radar returns 6, 10 or 15 tokens depending on the CoinGecko key (backend notes 7, 8, 12), so nothing
// here may assume a fixed length.
import type { RadarList } from '@/features/barkley/data-access/barkley-api'
import { timeAgo } from '@/features/barkley/util/format'
import { findingText } from '@/features/barkley/util/report-view'

/** The one title the page carries. It names the list that is on screen, so the switch below renames it. */
export const RADAR_TITLE: Record<RadarList, string> = { new: 'New on Solana', trending: 'Trending' }

/** Nothing came back. Not an error: CoinGecko simply had no token to show for this list. */
export const RADAR_EMPTY: Record<RadarList, string> = {
  new: 'No new tokens right now.',
  trending: 'Nothing trending right now.',
}

/**
 * The radar skips the copycat lookup to save quota (`impersonationChecked: false`), so its verdicts are
 * not the full check. The page says so once instead of dressing up every row.
 */
export const RADAR_PRELIMINARY = 'Preliminary. Tap for the full check.'

/**
 * The first sentence of a text, without its full stop: "Only $2 in its trading pools". The radar's own rows
 * go through `findingText` (report-view.ts), which splits the same sentence off a check's detail; the wallet
 * page still builds its reason lines from here.
 */
export function firstSentence(text: string): string | null {
  const sentence =
    text
      .trim()
      .split(/(?<=[.!?])\s+/)[0]
      ?.replace(/[.!]$/, '') ?? ''
  return sentence.length > 0 ? sentence : null
}

export interface RadarRowInput {
  name: string | null
  poolCreatedAt: string | null
  symbol: string | null
  topReason: { detail: string; label: string } | null
}

export interface RadarRowText {
  /** The muted line, or nothing when the item carries no fact worth a line. */
  subtitle: string | undefined
  title: string
}

/** A finding longer than this already fills the two lines a row has; then the age stays off. */
const AGE_FITS = 64

/** An unreadable timestamp sorts last instead of poisoning the comparison with NaN. */
function startedMs(iso: string | null): number {
  const ms = iso ? Date.parse(iso) : Number.NaN
  return Number.isNaN(ms) ? 0 : ms
}

/** `timeAgo` writes "just now" for a sentence of its own; after a full stop it has to start like one. */
function asSentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The name only when it says something the bold line does not already say. */
function otherName(name: string | null, title: string): string | null {
  const text = name?.trim() ?? ''
  if (text.length === 0 || text.toLowerCase() === title.toLowerCase()) return null
  return text
}

/**
 * One row: the ticker bold, and under it the finding that decided the verdict ("Only $2 in its trading
 * pools"), taken as the first sentence of the reason. The name of a check ("Trading since") is not a
 * finding, so it never stands alone; without a reason the name of the token takes the line. On the New
 * list how old the token is follows as its own short sentence, when there is room for it.
 */
export function radarRowText(item: RadarRowInput, list: RadarList, now?: number): RadarRowText {
  const title = item.symbol?.trim() || item.name?.trim() || 'Unknown token'
  const finding = (item.topReason ? findingText(item.topReason.detail).finding : '') || null
  const age = list === 'new' && item.poolCreatedAt ? asSentence(timeAgo(item.poolCreatedAt, now)) : null
  const first = finding ?? otherName(item.name, title)
  const parts = [first, first !== null && first.length > AGE_FITS ? null : age].filter((part) => part !== null)
  return { subtitle: parts.length > 0 ? parts.join('. ') : undefined, title }
}

/** Newest first on the New list, however the server ordered it. Trending is a ranking, so it keeps its order. */
export function radarOrder<T extends { poolCreatedAt: string | null }>(items: readonly T[], list: RadarList): T[] {
  if (list !== 'new') return [...items]
  return [...items].sort((a, b) => startedMs(b.poolCreatedAt) - startedMs(a.poolCreatedAt))
}

/** "15 tokens. Checked just now. Pull down to refresh." */
export function radarFootText({ count, now, updatedAt }: { count: number; now?: number; updatedAt: string }): string {
  const tokens = `${count} ${count === 1 ? 'token' : 'tokens'}`
  return `${tokens}. Checked ${timeAgo(updatedAt, now)}. Pull down to refresh.`
}
