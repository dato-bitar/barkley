// Barks lite (backend request 5): ask the proxy what changed, remember the snapshot, fill the inbox.
// No notification code here: `runBarksCheck` returns the fresh barks, and whoever calls it decides whether
// to show them (`barks-task.ts` turns them into local notifications, the Alerts tab only lists them).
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

/**
 * A token every CoinGecko plan knows (API.md uses it as its own example). Top holders are the one
 * endpoint only the analyst key serves, so a 404 for this mint means the small plan is in use.
 */
const PROBE_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

/**
 * How many mints one check may carry. `/v1/health` no longer tells us the plan (backend note 11), so
 * the holders endpoint answers it instead: 200 = analyst key, 404 = demo key. Asked once per app run.
 * Any other failure throws and the check waits: guessing the small limit would drop mints from the
 * snapshot, and the next good check would bark "new token" for each of them.
 */
async function resolveMintLimit(): Promise<number> {
  if (!cachedPlan) {
    try {
      await barkleyApi.holders(PROBE_MINT)
      cachedPlan = 'pro'
    } catch (error: unknown) {
      if (!(error instanceof BarkleyApiError && error.status === 404)) throw error
      cachedPlan = 'demo'
    }
  }
  return MINT_LIMITS[cachedPlan]
}

/**
 * The cap the next check will use, for the "Watching N tokens" line. The demo cap until a check has
 * learned the plan: it is the smaller of the two, so the line never promises more than is watched.
 */
export function currentMintLimit(): number {
  return cachedPlan ? MINT_LIMITS[cachedPlan] : MINT_LIMITS.demo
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
