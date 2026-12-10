// CoinGecko often has no mint/freeze authority data (e.g. for Token-2022 tokens like PYUSD).
// When it is missing, read it straight from the Solana mint account via JSON-RPC.
import type { CoinGeckoClient } from '../coingecko/client'
import type { TokenInfoAttributes } from '../risk/types'

const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // Token-2022
])
const RPC_TIMEOUT_MS = 5_000
const CACHE_TTL_MS = 10 * 60 * 1000
const REVOKED_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX = 500

export interface MintAuthorities {
  mintAuthority: boolean
  freezeAuthority: boolean
}

export type MintAuthorityReader = (mint: string) => Promise<MintAuthorities | null>

export interface ReaderOptions {
  fetch: typeof fetch
  rpcUrl: string
  cache?: Map<string, { expiresAt: number; value: MintAuthorities }>
  /** Shared across requests: while the RPC is down, skip it instead of making every report wait for two timeouts. */
  outage?: { until: number }
  /** Per request: how many RPC calls this request may still make (Workers Free allows 50 subrequests in total). */
  budget?: { remaining: number }
}

const OUTAGE_PAUSE_MS = 30_000

/** Takes one RPC call from the request budget; false when it is used up (no budget = unlimited). */
function spend(options: ReaderOptions): boolean {
  if (!options.budget) return true
  if (options.budget.remaining <= 0) return false
  options.budget.remaining -= 1
  return true
}

interface ParsedMintAccount {
  result?: {
    value?: {
      owner?: string
      data?: { parsed?: { type?: string; info?: { mintAuthority?: string | null; freezeAuthority?: string | null } } }
    } | null
  }
}

function parseAuthorities(body: ParsedMintAccount): MintAuthorities | null {
  const account = body.result?.value
  const parsed = account?.data?.parsed
  if (!account?.owner || !TOKEN_PROGRAMS.has(account.owner) || parsed?.type !== 'mint' || !parsed.info) return null
  const { mintAuthority, freezeAuthority } = parsed.info
  if (mintAuthority === undefined || freezeAuthority === undefined) return null
  return { mintAuthority: mintAuthority !== null, freezeAuthority: freezeAuthority !== null }
}

type Attempt = { value: MintAuthorities | null; retry: boolean }

async function lookupOnce(options: ReaderOptions, mint: string): Promise<Attempt> {
  try {
    const response = await options.fetch(options.rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getAccountInfo',
        params: [mint, { encoding: 'jsonParsed' }],
      }),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
    })
    if (!response.ok) {
      console.error('solana rpc refused', response.status, mint)
      // 4xx other than rate limiting will not get better on a retry.
      return { value: null, retry: response.status === 429 || response.status >= 500 }
    }
    const body = (await response.json()) as ParsedMintAccount & { error?: { message?: string } }
    if (body.error) {
      console.error('solana rpc error', body.error.message, mint)
      return { value: null, retry: true }
    }
    const value = parseAuthorities(body)
    if (!value) {
      const account = body.result?.value
      console.error(
        'solana rpc unexpected answer',
        mint,
        account ? `${account.owner}:${account.data?.parsed?.type}` : 'no account',
      )
    }
    return { value, retry: false }
  } catch (error: unknown) {
    // Only the error type: a message could echo the RPC URL, which contains the API key.
    console.error('solana rpc failed', error instanceof Error ? error.name : 'unknown', mint)
    return { value: null, retry: true }
  }
}

export function createMintAuthorityReader(options: ReaderOptions): MintAuthorityReader {
  return async (mint) => {
    const cached = options.cache?.get(mint)
    if (cached && cached.expiresAt > Date.now()) return cached.value
    if (options.outage && options.outage.until > Date.now()) return null
    // One retry for timeouts, rate limits and server hiccups (seen on public RPCs); the report works either way.
    if (!spend(options)) return null
    let attempt = await lookupOnce(options, mint)
    if (attempt.retry && spend(options)) attempt = await lookupOnce(options, mint)
    if (attempt.retry && options.outage) options.outage.until = Date.now() + OUTAGE_PAUSE_MS
    const value = attempt.value
    // Only real answers are cached. A remembered "nothing found" once hid a bug for a whole calibration run.
    if (options.cache && value) {
      if (options.cache.size >= CACHE_MAX) options.cache.delete(options.cache.keys().next().value as string)
      // A revoked authority can never be restored, so that answer stays valid; active ones may be revoked later.
      const revoked = !value.mintAuthority && !value.freezeAuthority
      options.cache.set(mint, { expiresAt: Date.now() + (revoked ? REVOKED_TTL_MS : CACHE_TTL_MS), value })
    }
    return value
  }
}

const isKnown = (value: string | null | undefined): boolean => value === 'yes' || value === 'no'

/** Fills missing authority fields from the chain; returns a new object and never overwrites CoinGecko's own answer. */
export async function withChainAuthorities(
  info: TokenInfoAttributes,
  read: MintAuthorityReader,
): Promise<TokenInfoAttributes> {
  if (isKnown(info.mint_authority) && isKnown(info.freeze_authority)) return info
  const chain = await read(info.address)
  if (!chain) return info
  return {
    ...info,
    mint_authority: isKnown(info.mint_authority) ? info.mint_authority : chain.mintAuthority ? 'yes' : 'no',
    freeze_authority: isKnown(info.freeze_authority) ? info.freeze_authority : chain.freezeAuthority ? 'yes' : 'no',
  }
}

/** Decorates a CoinGecko client so every token info carries authority data whenever the chain can provide it. */
export function withMintAuthorityFallback(client: CoinGeckoClient, read: MintAuthorityReader): CoinGeckoClient {
  return { ...client, tokenInfo: async (mint) => withChainAuthorities(await client.tokenInfo(mint), read) }
}
