import {
  CHART_RANGES,
  type ChartRange,
  type CoinGeckoClient,
  type CoinGeckoPlan,
  type Holder,
  type HolderCountPoint,
  type SearchHit,
  UpstreamError,
} from './coingecko/client'
import { fail, isSolanaAddress, mapWithLimit, ok } from './http'
import { buildReport } from './risk/score'
import type { ImpersonatedToken, PoolAttributes, RiskReport, TokenInfoAttributes } from './risk/types'

export const MAX_BATCH = 20
const BATCH_CONCURRENCY = 4

export interface LoadOptions {
  /** Costs one extra CoinGecko search call, so only single-token reports use it (not batches). */
  detectImpersonation?: boolean
}

export async function loadReport(
  client: CoinGeckoClient,
  mint: string,
  now: Date,
  options: LoadOptions = {},
): Promise<RiskReport> {
  const [info, pools] = await Promise.all([client.tokenInfo(mint), client.tokenPools(mint)])
  if (!options.detectImpersonation) return buildReport(info, pools, now)
  const check = await findImpersonated(client, info, pools)
  return buildReport(info, pools, now, { impersonates: check.impersonates, impersonationChecked: check.checked })
}

const MIN_IMPERSONATION_QUERY = 2
// A copy trades far less than the original; a legit token with a shared generic symbol usually does not.
const COPYCAT_VOLUME_RATIO = 10
const ZERO_WIDTH = /[​-‍⁠﻿]/g

export interface ImpersonationCheck {
  impersonates: ImpersonatedToken | null
  /** False when the lookup failed; the report then never says "low risk" for an unlisted token. */
  checked: boolean
}

/** Folds look-alike forms (full-width letters, ligatures) and strips invisible characters before comparing names. */
export function normalizeName(value: string | null | undefined): string {
  return (value ?? '').normalize('NFKC').replace(ZERO_WIDTH, '').trim().toLowerCase()
}

/** Letters and digits only, so "Bonk!" and "B o n k" compare equal to "bonk". */
function compactName(value: string | null | undefined): string {
  return normalizeName(value).replace(/[^\p{L}\p{N}]/gu, '')
}

// Copycats copy the full name. A shared symbol ("AI", "CAT") or a name that merely contains another
// ("Bonkers Arcade" vs "Bonk") is common among legit tokens and must not trigger an accusation.
function namesMatch(info: TokenInfoAttributes, hit: SearchHit): boolean {
  const name = compactName(info.name)
  return name.length > 0 && name === compactName(hit.name)
}

function maxVolume(pools: readonly PoolAttributes[]): number {
  return pools.reduce((max, p) => Math.max(max, Number(p.volume_usd?.h24) || 0), 0)
}

/** An unlisted token that copies the name of a CoinGecko-listed Solana token and trades far less is a copycat. */
export async function findImpersonated(
  client: CoinGeckoClient,
  info: TokenInfoAttributes,
  pools: readonly PoolAttributes[],
): Promise<ImpersonationCheck> {
  if (info.coingecko_coin_id || info.gt_verified) return { impersonates: null, checked: true }
  const symbol = normalizeName(info.symbol)
  const query = symbol.length >= MIN_IMPERSONATION_QUERY ? symbol : normalizeName(info.name)
  if (query.length < MIN_IMPERSONATION_QUERY) return { impersonates: null, checked: true }
  try {
    const ownVolume = maxVolume(pools)
    const original = (await client.searchPools(query)).find(
      (hit) =>
        hit.listedOnCoinGecko &&
        hit.address !== info.address &&
        namesMatch(info, hit) &&
        ownVolume * COPYCAT_VOLUME_RATIO < (hit.volume24hUsd ?? 0),
    )
    const impersonates = original
      ? { address: original.address, name: original.name, symbol: original.symbol, imageUrl: original.imageUrl }
      : null
    return { impersonates, checked: true }
  } catch (error: unknown) {
    // Never fail the whole report because of the copycat check, but do not pretend it passed either.
    console.error('impersonation check failed', error)
    return { impersonates: null, checked: false }
  }
}

export function upstreamFailure(error: unknown): Response {
  if (error instanceof UpstreamError) {
    if (error.status === 404) return fail(404, 'This token is not in CoinGecko onchain data (yet).')
    if (error.status === 429) return fail(503, 'Too many requests to CoinGecko right now. Try again in a minute.')
    if (error.status === 401 || error.status === 403) return fail(502, 'The data service is misconfigured.')
  }
  console.error('upstream failure', error)
  return fail(502, 'Could not load data from CoinGecko. Try again.')
}

export async function handleToken(client: CoinGeckoClient, mint: string, now: Date): Promise<Response> {
  if (!isSolanaAddress(mint)) return fail(400, 'That is not a valid Solana token address.')
  try {
    return ok(await loadReport(client, mint, now, { detectImpersonation: true }))
  } catch (error: unknown) {
    return upstreamFailure(error)
  }
}

export async function handleSearch(client: CoinGeckoClient, query: string | null): Promise<Response> {
  const trimmed = (query ?? '').trim()
  if (trimmed.length < 2 || trimmed.length > 64) return fail(400, 'Type 2 to 64 characters to search.')
  try {
    return ok((await client.searchPools(trimmed)).slice(0, 10))
  } catch (error: unknown) {
    return upstreamFailure(error)
  }
}

function isChartRange(value: string): value is ChartRange {
  return (CHART_RANGES as readonly string[]).includes(value)
}

export async function handleChart(
  client: CoinGeckoClient,
  mint: string,
  pool: string | null,
  range: string | null = null,
): Promise<Response> {
  if (!isSolanaAddress(mint) || !isSolanaAddress(pool)) return fail(400, 'Invalid token or pool address.')
  if (range !== null && !isChartRange(range)) return fail(400, `Range must be one of ${CHART_RANGES.join(', ')}.`)
  try {
    return ok(await client.poolOhlcv(pool, mint, range ?? undefined))
  } catch (error: unknown) {
    if (error instanceof UpstreamError && error.status === 404) return fail(404, 'No price chart for this pool yet.')
    return upstreamFailure(error)
  }
}

const MAX_TRADES = 10

export async function handleTrades(client: CoinGeckoClient, mint: string, pool: string | null): Promise<Response> {
  if (!isSolanaAddress(mint) || !isSolanaAddress(pool)) return fail(400, 'Invalid token or pool address.')
  try {
    const trades = await client.poolTrades(pool, mint)
    return ok([...trades].sort((a, b) => b.t - a.t).slice(0, MAX_TRADES))
  } catch (error: unknown) {
    if (error instanceof UpstreamError && error.status === 404) return fail(404, 'No trades for this pool yet.')
    return upstreamFailure(error)
  }
}

const MAX_HOLDERS = 10

export interface HoldersView {
  top: Holder[]
  /** Latest holder count from the history, null if the history is unavailable. */
  count: number | null
  history: HolderCountPoint[]
}

/** Top holders + 30-day holder count (API request E). Needs the Analyst plan; the history is optional. */
export async function handleHolders(client: CoinGeckoClient, mint: string, plan: CoinGeckoPlan): Promise<Response> {
  if (!isSolanaAddress(mint)) return fail(400, 'That is not a valid Solana token address.')
  if (plan !== 'pro') return fail(404, 'Top holders are not available on this server.')
  const [top, history] = await Promise.allSettled([client.topHolders(mint), client.holdersHistory(mint)])
  if (top.status === 'rejected') {
    if (top.reason instanceof UpstreamError && top.reason.status === 404)
      return fail(404, 'No holder data for this token yet.')
    return upstreamFailure(top.reason)
  }
  const points = history.status === 'fulfilled' ? history.value : []
  const view: HoldersView = {
    top: top.value.slice(0, MAX_HOLDERS),
    count: points.at(-1)?.count ?? null,
    history: points,
  }
  return ok(view)
}

export interface BatchItem {
  mint: string
  report: RiskReport | null
  error: string | null
}

export function parseBatchBody(body: unknown, maxBatch: number = MAX_BATCH): string[] | string {
  const mints = (body as { mints?: unknown } | null)?.mints
  if (!Array.isArray(mints) || mints.length === 0) return 'Send {"mints": [...]} with at least one address.'
  if (mints.length > maxBatch) return `At most ${maxBatch} tokens per request.`
  if (!mints.every(isSolanaAddress)) return 'Every entry must be a valid Solana token address.'
  return [...new Set(mints)]
}

export interface BatchOptions {
  maxBatch?: number
  /** Charges the caller's rate limit once per token; resolves false when the limit is hit. */
  consume?: (units: number) => Promise<boolean>
}

export async function handleBatch(
  client: CoinGeckoClient,
  body: unknown,
  now: Date,
  options: BatchOptions = {},
): Promise<Response> {
  const parsed = parseBatchBody(body, options.maxBatch)
  if (typeof parsed === 'string') return fail(400, parsed)
  if (options.consume && !(await options.consume(parsed.length))) {
    return fail(429, 'Slow down a little and try again in a minute.')
  }
  const items = await mapWithLimit(parsed, BATCH_CONCURRENCY, async (mint): Promise<BatchItem> => {
    try {
      return { mint, report: await loadReport(client, mint, now), error: null }
    } catch (error: unknown) {
      const notFound = error instanceof UpstreamError && error.status === 404
      if (!notFound) console.error('batch item failed', mint, error)
      return { mint, report: null, error: notFound ? 'No CoinGecko data for this token.' : 'Could not load data.' }
    }
  })
  return ok(items)
}
