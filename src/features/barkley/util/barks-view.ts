// Where a bark leads. How it looks is decided in `alerts-view.ts`.
import { isTokenAddress } from '@/features/barkley/util/parse-token-input'

const DEEP_LINK = /^barkley:\/\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})$/

/**
 * Where tapping a bark goes: its deep link `barkley://token/<mint>` becomes the report route.
 * A link we cannot read falls back to the bark's own mint; junk leads nowhere and the row stays quiet.
 */
export function barkTokenRoute(url: string, mint: string): string | null {
  const fromLink = DEEP_LINK.exec(url.trim())?.[1]
  if (fromLink) return `/token/${fromLink}`
  return isTokenAddress(mint.trim()) ? `/token/${mint.trim()}` : null
}
