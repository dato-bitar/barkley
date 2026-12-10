// Words for the radar page. Every count comes out of the data: the radar returns 6, 15 or 20 tokens
// depending on the CoinGecko key (backend request 7), so no text here may assume a fixed length.
import { ageText, timeAgo } from '@/features/barkley/util/format'

export interface RadarSubtitleInput {
  poolCreatedAt: string | null
  topReason: { label: string; detail: string } | null
  /** Radar skips the copycat lookup to save quota, so its verdict is preliminary. */
  impersonationChecked: boolean
}

/** "3 of 12" — the second number is how many tokens came back, never a fixed 20. */
export function radarCountText(high: number, total: number): string {
  return `${high} of ${total}`
}

/** The first sentence of a reason, without its full stop: "Only $2 in its trading pools". */
export function firstSentence(text: string): string | null {
  const sentence =
    text
      .trim()
      .split(/(?<=[.!?])\s+/)[0]
      ?.replace(/[.!]$/, '') ?? ''
  return sentence.length > 0 ? sentence : null
}

/**
 * One line per token: the reason that decided the verdict, said as a sentence ("Only $2 in its trading pools").
 * The check's name ("Trading since") is not a reason, so it never stands alone. Without a reason, the age.
 */
export function radarSubtitle(item: RadarSubtitleInput, now?: number): string {
  const reason = item.topReason ? firstSentence(item.topReason.detail) : null
  return reason ?? ageText(item.poolCreatedAt, now) ?? 'No details reported'
}

/** "2 tokens skipped (no data)", or null when nothing was skipped. */
export function skippedText(skipped: number): string | null {
  if (!Number.isFinite(skipped) || skipped <= 0) return null
  return `${skipped} ${skipped === 1 ? 'token' : 'tokens'} skipped (no data)`
}

/** "Updated 2 min ago". */
export function radarUpdatedText(updatedAt: string, now?: number): string {
  return `Updated ${timeAgo(updatedAt, now)}`
}
