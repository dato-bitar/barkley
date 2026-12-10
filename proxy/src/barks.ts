// "Barks": stateless change alerts. The app keeps the last snapshot on the phone and sends it with each check;
// the server compares it with fresh CoinGecko data and returns what changed. Nothing about the user is stored.
import {
  type Bark,
  type Observation,
  PLACEHOLDER,
  RISK_LEVELS,
  type Snapshot,
  type SnapshotEntry,
  step,
} from './barks-rules'
import type { CoinGeckoClient } from './coingecko/client'
import { loadReport } from './handlers'
import { toNumber } from './risk/format'
import { hasEnoughData, trustedPoolsReserve } from './risk/score'
import { fail, isSolanaAddress, mapWithLimit, ok } from './http'
import type { RiskLevel } from './risk/types'
import { cleanText, MAX_SYMBOL } from './risk/untrusted'

export type { Bark, BarkKind, Observation, Snapshot, SnapshotEntry } from './barks-rules'

const CONCURRENCY = 4
const MAX_CALM_CHECKS = 1_000

export interface BarksRequest {
  mints: string[]
  holdings: Set<string>
  previous: Snapshot | null
}

/** Diff for many tokens. `previous === null` = first run: only a baseline, never barks. */
export function computeBarks(
  previous: Snapshot | null,
  observations: Record<string, Observation>,
  holdings: ReadonlySet<string>,
  at: Date,
): { snapshot: Snapshot; barks: Bark[] } {
  const snapshot: Snapshot = {}
  const barks: Bark[] = []
  for (const [mint, now] of Object.entries(observations)) {
    const result = step({
      mint,
      before: previous?.[mint],
      now,
      firstRun: previous === null,
      inWallet: holdings.has(mint),
      at,
    })
    snapshot[mint] = result.entry
    barks.push(...result.barks)
  }
  return { snapshot, barks }
}

function isRisk(value: unknown): value is RiskLevel {
  return RISK_LEVELS.includes(value as RiskLevel)
}

function optionalNumber(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

/** Validates one untrusted snapshot entry. Older entries without the newer fields are upgraded. */
function parseEntry(value: unknown): SnapshotEntry | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  const risk = raw.risk === null ? null : isRisk(raw.risk) ? raw.risk : undefined
  const liquidityUsd = optionalNumber(raw.liquidityUsd)
  const poolAddress = raw.poolAddress === undefined || raw.poolAddress === null ? null : raw.poolAddress
  const alertedRisk = raw.alertedRisk === undefined || raw.alertedRisk === null ? risk : raw.alertedRisk
  const calmChecks = raw.calmChecks === undefined ? 0 : raw.calmChecks
  const poolsLiquidityUsd = optionalNumber(raw.poolsLiquidityUsd)
  const rugSuspect = raw.rugSuspect === undefined ? false : raw.rugSuspect
  if (risk === undefined || liquidityUsd === undefined || poolsLiquidityUsd === undefined) return null
  if (typeof rugSuspect !== 'boolean') return null
  if (poolAddress !== null && !isSolanaAddress(poolAddress)) return null
  if (alertedRisk !== null && !isRisk(alertedRisk)) return null
  if (
    typeof calmChecks !== 'number' ||
    !Number.isInteger(calmChecks) ||
    calmChecks < 0 ||
    calmChecks > MAX_CALM_CHECKS
  ) {
    return null
  }
  const symbol = typeof raw.symbol === 'string' ? cleanText(raw.symbol, MAX_SYMBOL) : null
  return {
    risk,
    liquidityUsd,
    poolAddress,
    symbol,
    alertedRisk: alertedRisk ?? null,
    calmChecks,
    poolsLiquidityUsd,
    rugSuspect,
  }
}

function parseSnapshot(value: unknown, maxEntries: number): Snapshot | null | string {
  if (value === undefined || value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) return 'previous must be an object or null.'
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length > maxEntries) return `previous may hold at most ${maxEntries} tokens.`
  const snapshot: Snapshot = {}
  for (const [mint, raw] of entries) {
    const entry = parseEntry(raw)
    // isSolanaAddress also rejects "__proto__" and friends.
    if (!isSolanaAddress(mint) || !entry) return 'previous has an invalid entry.'
    snapshot[mint] = entry
  }
  return snapshot
}

export function parseBarksBody(body: unknown, maxMints: number): BarksRequest | string {
  const input = (body ?? {}) as { mints?: unknown; holdings?: unknown; previous?: unknown }
  const { mints, holdings = [] } = input
  if (!Array.isArray(mints) || mints.length === 0) return 'Send {"mints": [...]} with at least one address.'
  if (mints.length > maxMints) return `At most ${maxMints} tokens per check.`
  if (!mints.every(isSolanaAddress)) return 'Every entry must be a valid Solana token address.'
  if (!Array.isArray(holdings) || !holdings.every((h) => typeof h === 'string' && mints.includes(h))) {
    return 'holdings must be a subset of mints.'
  }
  const previous = parseSnapshot(input.previous, maxMints * 5)
  if (typeof previous === 'string') return previous
  return { mints: [...new Set(mints as string[])], holdings: new Set(holdings as string[]), previous }
}

export async function handleBarks(
  client: CoinGeckoClient,
  body: unknown,
  now: Date,
  maxMints: number,
  /** Charged after validation with the number of unique tokens; false = over the rate limit. */
  consume?: (tokens: number) => Promise<boolean>,
): Promise<Response> {
  const parsed = parseBarksBody(body, maxMints)
  if (typeof parsed === 'string') return fail(400, parsed)
  if (consume && !(await consume(parsed.mints.length)))
    return fail(429, 'Slow down a little and try again in a minute.')
  const results = await mapWithLimit(parsed.mints, CONCURRENCY, async (mint) => {
    try {
      // Same request as inside loadReport: shared in flight and cached, so no extra upstream call.
      const [report, pools] = await Promise.all([loadReport(client, mint, now), client.tokenPools(mint)])
      const previousPool = parsed.previous?.[mint]?.poolAddress
      const tracked =
        previousPool && previousPool !== report.market.topPoolAddress
          ? pools.find((p) => p.address === previousPool)
          : undefined
      const observation: Observation = {
        risk: report.risk,
        // The main pool's own reserve, not the multi-pool sum: a second pool going quiet must not look like a rug.
        liquidityUsd: report.market.topPoolLiquidityUsd,
        poolAddress: report.market.topPoolAddress,
        symbol: report.symbol,
        confident: hasEnoughData(report.signals),
        poolsLiquidityUsd: trustedPoolsReserve(pools, mint),
        previousPoolLiquidityUsd: tracked ? toNumber(tracked.reserve_in_usd) : undefined,
      }
      return { mint, observation }
    } catch (error: unknown) {
      console.error('bark check failed', mint, error)
      return { mint, observation: null }
    }
  })
  const observations: Record<string, Observation> = {}
  const failed: string[] = []
  for (const { mint, observation } of results) {
    if (observation) observations[mint] = observation
    else failed.push(mint)
  }
  const { snapshot, barks } = computeBarks(parsed.previous, observations, parsed.holdings, now)
  // A failed token keeps its old entry, or gets a placeholder, so a hiccup can never fake a "new token" bark later.
  // Tokens the phone stopped checking drop out, so the snapshot never grows beyond the checked list.
  for (const mint of failed) snapshot[mint] = parsed.previous?.[mint] ?? PLACEHOLDER
  return ok({ checkedAt: now.toISOString(), snapshot, barks, failed })
}
