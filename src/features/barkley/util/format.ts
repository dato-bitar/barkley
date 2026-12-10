// Small text helpers for the screens. Numbers always carry a unit or word (FRONTEND-PLAN §10).

/** "3 days old", "2 years old", "5 hours old". */
export function ageText(iso: string | null, now: number = Date.now()): string | null {
  if (!iso) return null
  const ms = now - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return null
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 1) return 'Less than an hour old'
  if (hours < 48) return `${hours} ${hours === 1 ? 'hour' : 'hours'} old`
  const days = Math.floor(hours / 24)
  if (days < 60) return `${days} days old`
  const months = Math.floor(days / 30)
  if (months < 24) return `${months} months old`
  return `${Math.floor(days / 365)} years old`
}

/** 1,204 · 742K · 1.2M */
export function formatCount(value: number | null): string {
  if (value === null) return '–'
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (value >= 100_000) return `${Math.round(value / 1000)}K`
  return value.toLocaleString('en-US')
}

/** "21:04", or "–" when the timestamp cannot be read. */
export function clockTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '–'
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** "2 min ago" / "1 h ago" / "3 days ago", or "recently" when the timestamp cannot be read. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return 'recently'
  const minutes = Math.max(0, Math.floor((now - then) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.floor(hours / 24)} days ago`
}

/** The backend calls a token High risk below 45 points, or whenever a critical red flag fires (proxy/src/risk/score.ts). */
const HIGH_RISK_BELOW = 45

/**
 * The score as evidence for the verdict, or null when it would contradict it: a critical red flag can force
 * "High risk" while the score is still 78. Then the screen names the red flags instead of a reassuring number.
 */
export function scoreEvidence(risk: 'low' | 'medium' | 'high', score: number): string | null {
  if (risk === 'high' && score >= HIGH_RISK_BELOW) return null
  return `${score} of 100`
}

/** "1 red flag" / "3 red flags" */
export function redFlagText(count: number): string {
  return `${count} red ${count === 1 ? 'flag' : 'flags'}`
}

/** Below this a price needs more decimals than `toPrecision` is willing to write out. */
const TINY_PRICE = 0.0001

/** Up to `digits` significant digits as a plain decimal — `toPrecision` would answer "1.894e-7". */
function plainSignificant(value: number, digits: number): string {
  const leadingZeros = Math.max(0, -Math.floor(Math.log10(value)) - 1)
  const text = value.toFixed(Math.min(100, leadingZeros + digits))
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

/** "$1,204.55" · "$0.001234" · "$0.0000001894". Never scientific notation. */
export function formatPrice(value: number | null): string {
  if (value === null) return '–'
  if (value >= 1) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  // Memecoins trade at tiny prices; show 4 significant digits.
  if (value < TINY_PRICE && value > 0) return `$${plainSignificant(value, 4)}`
  return `$${value.toPrecision(4)}`
}

/** Hide the ticker when it only repeats the name ("Bonk  Bonk"). */
export function tickerIfDifferent(name: string | null, symbol: string | null): string | null {
  if (!symbol) return null
  if (name && name.trim().toLowerCase() === symbol.trim().toLowerCase()) return null
  return symbol
}
