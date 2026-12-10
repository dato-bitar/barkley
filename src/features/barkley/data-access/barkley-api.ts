// Types are shared with the proxy; `import type` is erased at build time, so no proxy code ships in the APK.
// Only `proxy/src/risk/*` is aliased as `@shared/*`, so the shapes of radar/holders/trades/barks live here.
import type { RiskLevel, RiskReport } from '@shared/types'

export type {
  ImpersonatedToken,
  MarketSnapshot,
  RiskLevel,
  RiskReport,
  Signal,
  SignalId,
  SignalStatus,
  TokenLinks,
} from '@shared/types'

/** Only the status: the proxy stopped telling callers its plan (backend note 11, security audit). */
export interface HealthStatus {
  status: 'ok'
}

export interface SearchHit {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  poolName: string
  liquidityUsd: number | null
  volume24hUsd: number | null
  /** Listed on CoinGecko's main site (reviewed). Impersonators almost never are. */
  listedOnCoinGecko: boolean
}

export type ChartRange = '24h' | '48h' | '7d' | '30d'

export const CHART_RANGES: readonly ChartRange[] = ['24h', '48h', '7d', '30d']

export interface ChartPoint {
  /** Unix seconds. */
  t: number
  /** Close price in USD. */
  c: number
}

export interface Trade {
  /** Unix seconds. */
  t: number
  kind: 'buy' | 'sell'
  amountUsd: number
  wallet: string
  txHash: string
}

export interface Holder {
  address: string
  percentage: number | null
  /** CoinGecko's label for known wallets (exchanges, treasuries), if any. */
  label: string | null
  valueUsd: number | null
}

export interface HolderCountPoint {
  /** Unix seconds. */
  t: number
  count: number
}

export interface HoldersView {
  top: Holder[]
  /** Latest holder count from the history, null when the history is unavailable. */
  count: number | null
  history: HolderCountPoint[]
}

export type RadarList = 'new' | 'trending'

export interface RadarItem {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  poolCreatedAt: string | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  priceChange24hPct: number | null
  risk: RiskLevel
  score: number
  topReason: { label: string; detail: string } | null
  /** Radar skips the copycat lookup to save quota; unlisted tokens are therefore never "low" here. */
  impersonationChecked: boolean
}

export interface Radar {
  list: RadarList
  updatedAt: string
  counts: Record<RiskLevel, number>
  items: RadarItem[]
  /** Tokens left out because their data could not be loaded. */
  skipped: number
}

export interface BatchItem {
  mint: string
  report: RiskReport | null
  error: string | null
}

export type BarkKind = 'new_token' | 'rug_alert' | 'verdict_change'

export interface Bark {
  /** Derived from the state change, so a retried request yields the same id (the app dedupes on it). */
  id: string
  kind: BarkKind
  mint: string
  title: string
  body: string
  createdAt: string
  /** Deep link into the app's token report, e.g. `barkley://token/<mint>`. */
  url: string
}

/**
 * The server's change-detection state. Opaque on purpose: the app stores it verbatim
 * and sends the last one back unchanged (it carries the debounce fields).
 */
export type BarksSnapshot = Record<string, unknown>

export interface BarksRequest {
  /** Wallet holdings ∪ watchlist, at most 8 (demo) / 20 (analyst). */
  mints: string[]
  /** Subset of `mints` that currently sits in the wallet (drives `new_token`). */
  holdings: string[]
  /** The snapshot of the previous answer, unchanged. `null` = first run (never barks). */
  previous: BarksSnapshot | null
}

export interface BarksResponse {
  checkedAt: string
  snapshot: BarksSnapshot
  barks: Bark[]
  /** Tokens that could not be checked; their old snapshot entry is kept. */
  failed: string[]
}

export class BarkleyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'BarkleyApiError'
  }
}

const API_URL = (process.env.EXPO_PUBLIC_BARKLEY_API_URL ?? '').replace(/\/$/, '')
// A cold trending radar fans out into 15 reports and can take ~8 s; the backend asks for >= 20 s.
const TIMEOUT_MS = 25_000

const UNREADABLE = 'The server sent an unreadable answer.'
const SERVER_FAILED = 'Something went wrong on the server.'

type RawEnvelope = { success: boolean; data?: unknown; error?: unknown }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** The answer carries the envelope we expect. Anything else is a proxy we cannot read, not data. */
function isEnvelope(value: unknown): value is RawEnvelope {
  return isRecord(value) && typeof value.success === 'boolean'
}

/** A report without its list of checks would render as an empty verdict; treat it as unreadable. */
function hasSignals(data: unknown): boolean {
  return isRecord(data) && Array.isArray(data.signals)
}

async function request<T>(path: string, init?: RequestInit, validate?: (data: unknown) => boolean): Promise<T> {
  if (!API_URL) throw new BarkleyApiError('The app is missing its server address (EXPO_PUBLIC_BARKLEY_API_URL).', 0)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal })
    const body: unknown = await response.json().catch(() => null)
    if (!isEnvelope(body)) throw new BarkleyApiError(UNREADABLE, response.status)
    if (!body.success) {
      const message = typeof body.error === 'string' && body.error.trim().length > 0 ? body.error : SERVER_FAILED
      throw new BarkleyApiError(message, response.status)
    }
    if (validate && !validate(body.data)) throw new BarkleyApiError(UNREADABLE, response.status)
    return body.data as T
  } catch (error: unknown) {
    if (error instanceof BarkleyApiError) throw error
    const aborted = error instanceof Error && error.name === 'AbortError'
    throw new BarkleyApiError(aborted ? 'The server took too long. Try again.' : 'No connection to the server.', 0)
  } finally {
    clearTimeout(timer)
  }
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
}

const token = (mint: string) => `/v1/token/${encodeURIComponent(mint)}`

export const barkleyApi = {
  barks: (body: BarksRequest) => postJson<BarksResponse>('/v1/barks', body),
  batch: (mints: string[]) => postJson<BatchItem[]>('/v1/tokens', { mints }),
  chart: (mint: string, pool: string, range: ChartRange = '48h') =>
    request<ChartPoint[]>(`${token(mint)}/chart?pool=${encodeURIComponent(pool)}&range=${range}`),
  health: () => request<HealthStatus>('/v1/health'),
  holders: (mint: string) => request<HoldersView>(`${token(mint)}/holders`),
  /** Token balances of a wallet through the proxy's private Solana RPC (API.md, request K). Parse with `parseHoldings`. */
  holdings: (owner: string) => request<unknown>(`/v1/holdings?owner=${encodeURIComponent(owner)}`),
  radar: (list: RadarList) => request<Radar>(`/v1/radar?list=${list}`),
  report: (mint: string) => request<RiskReport>(token(mint), undefined, hasSignals),
  search: (query: string) => request<SearchHit[]>(`/v1/search?q=${encodeURIComponent(query)}`),
  trades: (mint: string, pool: string) => request<Trade[]>(`${token(mint)}/trades?pool=${encodeURIComponent(pool)}`),
}
