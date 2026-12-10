// Barks lite (backend request 5): ask the proxy what changed, remember the snapshot, fill the inbox.
// No notification code here — the local notification and the background task arrive with the native rebuild;
// `runBarksCheck` returns the fresh barks so whoever calls it can show them.
import { capMints, filterBarksByPrefs, MINT_LIMITS } from '@/features/barkley/util/barks-logic'

import { type Bark, barkleyApi, BarkleyApiError, type BarksResponse } from './barkley-api'
import { addBarksToInbox, getBarkPrefs, getBarksInbox, getBarksState, setBarksState } from './local-store'

export interface BarksCheckInput {
  /** Mints held by the connected wallet (from `useWalletHoldings`). */
  walletMints: readonly string[]
  watchlistMints: readonly string[]
}

export interface BarksCheckResult {
  /** New barks the user wants to see — not in the inbox before this check. Notify exactly these. */
  barks: Bark[]
  /** ISO timestamp of the check, null when there was nothing to check. */
  checkedAt: string | null
  /** Mints the server could not check this time. */
  failed: string[]
  /** How many mints were sent (0 = nothing to check, no request was made). */
  checked: number
}

let cachedPlan: 'demo' | 'pro' | null = null

/** Reads the plan once per app run; an unreachable health endpoint falls back to the smaller demo limit. */
async function resolveMintLimit(): Promise<number> {
  if (!cachedPlan) {
    try {
      cachedPlan = (await barkleyApi.health()).plan
    } catch {
      return MINT_LIMITS.demo
    }
  }
  return MINT_LIMITS[cachedPlan]
}

let inFlight: Promise<BarksCheckResult> | null = null

/**
 * One barks check. Sends the stored snapshot (null on the first run, which never barks), stores the
 * returned snapshot unchanged and adds the allowed barks to the inbox, deduplicated by id.
 * Throws `BarkleyApiError` when the request fails — callers decide whether to retry or stay quiet.
 *
 * Two callers at once (app start and the pull-to-refresh, say) share one request: a second check
 * would send the same snapshot twice and the server would answer the same barks twice.
 */
export function runBarksCheck(input: BarksCheckInput): Promise<BarksCheckResult> {
  if (inFlight) return inFlight
  const run = check(input).finally(() => {
    if (inFlight === run) inFlight = null
  })
  inFlight = run
  return run
}

async function check({ walletMints, watchlistMints }: BarksCheckInput): Promise<BarksCheckResult> {
  const limit = await resolveMintLimit()
  const { holdings, mints } = capMints(walletMints, watchlistMints, limit)
  if (mints.length === 0) return { barks: [], checkedAt: null, checked: 0, failed: [] }

  let response: BarksResponse
  try {
    response = await barkleyApi.barks({ holdings, mints, previous: getBarksState().snapshot })
  } catch (error: unknown) {
    // A snapshot the server rejects would be sent again on every check: forget it and start fresh.
    if (error instanceof BarkleyApiError && error.status === 400) {
      setBarksState({ lastCheckedAt: getBarksState().lastCheckedAt, snapshot: null })
    }
    throw error
  }
  // The snapshot is opaque and carries the server's debounce state: store it exactly as it came in.
  setBarksState({ lastCheckedAt: response.checkedAt, snapshot: response.snapshot })

  const wanted = filterBarksByPrefs(response.barks, getBarkPrefs())
  const known = new Set(getBarksInbox().map((item) => item.id))
  addBarksToInbox(wanted)
  return {
    barks: wanted.filter((bark) => !known.has(bark.id)),
    checkedAt: response.checkedAt,
    checked: mints.length,
    failed: response.failed,
  }
}

/** Forgets the cached plan, e.g. after the server address changed. */
export function resetBarksPlanCache(): void {
  cachedPlan = null
}
