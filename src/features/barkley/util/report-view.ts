// What the token page shows, as plain text work: the words of a check, the ranges a chart has, the price in words.
import type { ChartPoint, ChartRange, Signal } from '@/features/barkley/data-access/barkley-api'

export interface Finding {
  /** The measured fact, e.g. "Only $5,189 in its trading pools". Shown bold. */
  finding: string
  /** What it means for you, e.g. "Selling may be nearly impossible." Grey, and only when something is wrong. */
  meaning: string | null
}

/**
 * Splits a check's detail into the fact and what it means. The server writes the fact first and ends it with
 * a period ("Only $5,189 in its trading pools. Selling may be nearly impossible."); the period goes with the
 * sentence, not on the screen. A period inside a number ("$4.1M") never ends a sentence, so only one followed
 * by a space counts.
 */
export function findingText(detail: string): Finding {
  const text = detail.trim()
  const end = text.search(/\.(\s|$)/)
  if (end < 0) return { finding: text, meaning: null }
  const meaning = text.slice(end + 1).trim()
  return { finding: text.slice(0, end), meaning: meaning.length > 0 ? meaning : null }
}

/** Worst first: red, then amber, then what is fine. A status we do not know sorts last. */
const ORDER: Record<string, number> = { bad: 0, warn: 1, good: 2, unknown: 3 }
const ORDER_LAST = 9

export function sortedSignals(signals: readonly Signal[]): Signal[] {
  return [...signals].sort((a, b) => (ORDER[a.status] ?? ORDER_LAST) - (ORDER[b.status] ?? ORDER_LAST))
}

/** Only a check that found something explains itself; what is in order stays one quiet line. */
export function signalFinding(signal: Signal): Finding {
  const split = findingText(signal.detail)
  if (signal.status === 'bad' || signal.status === 'warn') return split
  return { finding: split.finding, meaning: null }
}

const HOUR_MS = 3_600_000
/** How long a range looks back, and how to say it. */
const RANGE: Record<ChartRange, { hours: number; words: string }> = {
  '24h': { hours: 24, words: '1 day' },
  '48h': { hours: 48, words: '2 days' },
  '7d': { hours: 24 * 7, words: '1 week' },
  '30d': { hours: 24 * 30, words: '1 month' },
}

export const RANGE_LABEL: Record<ChartRange, string> = { '24h': '1D', '48h': '2D', '7d': '1W', '30d': '1M' }

/**
 * Only the ranges the token has been trading for: a token one hour old has no week. The shortest range
 * always stays, so there is something to show while the token is brand new.
 */
export function rangesWithData(
  ranges: readonly ChartRange[],
  tradingSince: string | null,
  now: number = Date.now(),
): ChartRange[] {
  const started = tradingSince ? new Date(tradingSince).getTime() : Number.NaN
  if (!Number.isFinite(started)) return [...ranges]
  const hours = Math.max(0, (now - started) / HOUR_MS)
  return ranges.filter((range, at) => at === 0 || hours >= RANGE[range].hours)
}

/** "Down 41% in 1 day", "Up 6% in 1 month", or "Barely moved in 1 week". */
export function priceMoveText(changePct: number | null, range: ChartRange): string | null {
  if (changePct === null || !Number.isFinite(changePct)) return null
  const words = RANGE[range].words
  const percent = Math.round(Math.abs(changePct))
  if (percent === 0) return `Barely moved in ${words}`
  return `${changePct > 0 ? 'Up' : 'Down'} ${percent}% in ${words}`
}

/** What the price did over the points we drew, so the words always match the line on screen. */
export function changeOverPoints(points: readonly ChartPoint[]): number | null {
  if (points.length < 2) return null
  const first = points[0].c
  const last = points[points.length - 1].c
  if (!Number.isFinite(first) || first === 0) return null
  return ((last - first) / first) * 100
}

/** "$6.9K", "$210M", "$1.4B": how big a token is, short enough to sit beside its name. */
export function marketCapText(value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null
  const units: readonly { cut: number; suffix: string }[] = [
    { cut: 1_000_000_000, suffix: 'B' },
    { cut: 1_000_000, suffix: 'M' },
    { cut: 1_000, suffix: 'K' },
  ]
  for (const unit of units) {
    if (value >= unit.cut) {
      const scaled = (value / unit.cut).toFixed(1).replace(/\.0$/, '')
      return `$${scaled}${unit.suffix}`
    }
  }
  return `$${Math.round(value)}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Dec 10, 21:04": the moment under your finger on the chart. */
export function pointTimeText(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000)
  if (Number.isNaN(date.getTime())) return ''
  const clock = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${clock}`
}

/**
 * Two lines of about equal length, split at the space nearest the middle: "Grrr. This one" / "smells like trouble."
 * Wrapping by width would leave a single word alone on the second line.
 */
export function evenLines(text: string): string {
  const middle = text.length / 2
  let best = -1
  for (let at = text.indexOf(' '); at !== -1; at = text.indexOf(' ', at + 1)) {
    if (best === -1 || Math.abs(at - middle) < Math.abs(best - middle)) best = at
  }
  return best === -1 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`
}
