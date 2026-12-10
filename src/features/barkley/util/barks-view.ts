// How a bark looks and where it leads. Pure text and lookups, so the inbox screen stays a layout.
import type { BarkKind } from '@/features/barkley/data-access/barkley-api'
import { isTokenAddress } from '@/features/barkley/util/parse-token-input'
import type { IconName } from '@/features/ui/generated/icons'
import type { IconCircleVariant } from '@/features/ui/row'

export interface BarkLook {
  icon: IconName
  variant: IconCircleVariant
}

/** One sign per kind: colour is never the only signal (FRONTEND-PLAN §10). */
export const BARK_LOOK: Record<BarkKind, BarkLook> = {
  new_token: { icon: 'mid', variant: 'warn' },
  rug_alert: { icon: 'high', variant: 'bad' },
  verdict_change: { icon: 'unknown', variant: 'neutral' },
}

const UNKNOWN_LOOK: BarkLook = { icon: 'unknown', variant: 'neutral' }

/** A kind a later server version adds must not crash the inbox. */
export function barkLook(kind: string): BarkLook {
  return BARK_LOOK[kind as BarkKind] ?? UNKNOWN_LOOK
}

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

export interface BarksCheckLike {
  barks: readonly unknown[]
  checked: number
  failed: readonly string[]
}

/** What a finished "Check now" says out loud. Never a number without a word. */
export function barksCheckText(result: BarksCheckLike): string {
  if (result.checked <= 0) {
    return 'Nothing to check yet. Star a token and Barkley will keep an eye on it.'
  }
  const found =
    result.barks.length === 0
      ? `Checked ${result.checked} ${result.checked === 1 ? 'token' : 'tokens'}. Nothing new.`
      : `${result.barks.length} new ${result.barks.length === 1 ? 'bark' : 'barks'}.`
  const failed =
    result.failed.length > 0
      ? ` ${result.failed.length} ${result.failed.length === 1 ? 'token' : 'tokens'} could not be checked.`
      : ''
  return `${found}${failed}`
}
