// The wallet page's data (requests K, K2): token balances, SOL balance and price, approvals and empty accounts. The
// app used to ask the public Solana RPC itself, which rate-limits hard and refuses browser origins; through the proxy
// it uses our private RPC instead. The owner address is never logged.
import { fail, isSolanaAddress, ok } from '../http'
import { readJsonCapped } from '../limits'
import type { WalletHoldings } from '../risk/types'
import { approvalsOf, emptyAccountsOf, holdingsOf, readTokenAccount, type TokenAccount } from './token-accounts'

export type { EmptyTokenAccount, Holding, TokenApproval, WalletHoldings } from '../risk/types'

const TOKEN_PROGRAMS = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // Token-2022
] as const
const LAMPORTS_PER_SOL = 1_000_000_000
const RPC_TIMEOUT_MS = 8_000
const PRICE_TIMEOUT_MS = 2_000
// Short: after the user revokes an approval, the warning should disappear on the next open.
const CACHE_TTL_MS = 20_000
const CACHE_MAX = 200
// A wallet full of spam tokens can answer with megabytes; parsing that would blow the Worker's CPU limit. Measured:
// 2,000 accounts ≈ 0.9 MB ≈ 3.4 ms to read and parse; a normal wallet has < 100 accounts (≈ 45 KB).
const DEFAULT_MAX_BYTES = 1024 * 1024

/** Trading bots hold thousands of token accounts; listing them would break the Worker's CPU limit. */
export const TOO_BIG = Symbol('wallet too big')

/** null = the RPC failed (worth a retry); TOO_BIG = the wallet cannot be listed at all (a retry will not help). */
export type HoldingsReader = (owner: string) => Promise<WalletHoldings | typeof TOO_BIG | null>

export interface HoldingsOptions {
  fetch: typeof fetch
  rpcUrl: string
  cache?: Map<string, { expiresAt: number; value: WalletHoldings }>
  maxBytes?: number
  /** SOL in USD from CoinGecko (cached there for 5 minutes). */
  solPriceUsd?: () => Promise<number | null>
  /** How long the page waits for the price (default 2 s). */
  priceTimeoutMs?: number
}

/** `result.value` of one RPC call; null when it failed (one retry for rate limits, server errors and timeouts). */
async function rpcValue(options: HoldingsOptions, method: string, params: unknown[]): Promise<unknown> {
  let tooBig = false
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await options.fetch(options.rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method,
          params,
        }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      })
      if (!response.ok) {
        console.error('holdings rpc refused', response.status)
        if (response.status === 429 || response.status >= 500) continue
        return null
      }
      const body = (await readJsonCapped(response, options.maxBytes ?? DEFAULT_MAX_BYTES, () => {
        tooBig = true
      })) as { result?: { value?: unknown } } | null
      if (tooBig) return TOO_BIG
      const value = body?.result?.value
      if (value === undefined || value === null) {
        console.error('holdings rpc unexpected answer', method, body === null ? 'too big or not JSON' : 'no value')
        return null
      }
      return value
    } catch (error: unknown) {
      // Only the error type: a message could echo the RPC URL, which contains the API key.
      console.error('holdings rpc failed', error instanceof Error ? error.name : 'unknown')
    }
  }
  return null
}

async function accountsOf(
  options: HoldingsOptions,
  owner: string,
  programId: string,
): Promise<unknown[] | typeof TOO_BIG | null> {
  const value = await rpcValue(options, 'getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }])
  if (value === TOO_BIG) return TOO_BIG
  return Array.isArray(value) ? value : null
}

async function solBalanceOf(options: HoldingsOptions, owner: string): Promise<number | null> {
  const lamports = await rpcValue(options, 'getBalance', [owner])
  return typeof lamports === 'number' && Number.isFinite(lamports) && lamports >= 0 ? lamports / LAMPORTS_PER_SOL : null
}

/** CoinGecko's SOL price; a failure only leaves the price empty, the wallet still loads. */
async function solPriceOf(options: HoldingsOptions): Promise<number | null> {
  if (!options.solPriceUsd) return null
  // A slow CoinGecko must not hold up the wallet page: after a short wait, show it without the price.
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), options.priceTimeoutMs ?? PRICE_TIMEOUT_MS)
  })
  try {
    return await Promise.race([options.solPriceUsd(), timeout])
  } catch (error: unknown) {
    console.error('sol price failed', error instanceof Error ? error.name : 'unknown')
    return null
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

function remember(options: HoldingsOptions, owner: string, value: WalletHoldings): void {
  const { cache } = options
  // An unknown SOL balance should be retried on the next open, not repeated for the whole cache time.
  if (!cache || value.solBalance === null) return
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
  cache.set(owner, { expiresAt: Date.now() + CACHE_TTL_MS, value })
}

export function createHoldingsReader(options: HoldingsOptions): HoldingsReader {
  return async (owner) => {
    const cached = options.cache?.get(owner)
    if (cached && cached.expiresAt > Date.now()) return cached.value
    // Token lists first, so a test RPC sees the calls in a fixed order: Token, Token-2022, SOL balance.
    const [token, token2022, solBalance, priceUsd] = await Promise.all([
      accountsOf(options, owner, TOKEN_PROGRAMS[0]),
      accountsOf(options, owner, TOKEN_PROGRAMS[1]),
      // A missing SOL balance or price is shown as unknown; a missing token list would make the whole answer wrong.
      solBalanceOf(options, owner),
      solPriceOf(options),
    ])
    if (token === TOO_BIG || token2022 === TOO_BIG) return TOO_BIG
    if (!token || !token2022) return null
    const accounts = [
      ...token.map((entry) => readTokenAccount(entry, TOKEN_PROGRAMS[0], owner)),
      ...token2022.map((entry) => readTokenAccount(entry, TOKEN_PROGRAMS[1], owner)),
    ].filter((a): a is TokenAccount => a !== null)
    const { items, truncated } = holdingsOf(accounts)
    const approvals = approvalsOf(accounts)
    const empty = emptyAccountsOf(accounts)
    const value: WalletHoldings = {
      owner,
      sol: { amount: solBalance, priceUsd },
      solBalance,
      items,
      truncated,
      approvals: approvals.approvals,
      approvalsTruncated: approvals.truncated,
      emptyAccounts: empty.emptyAccounts,
      emptyAccountsTruncated: empty.truncated,
      emptyAccountsRentSol: empty.rentSol,
    }
    remember(options, owner, value)
    return value
  }
}

export async function handleHoldings(read: HoldingsReader, owner: string | null): Promise<Response> {
  if (!isSolanaAddress(owner)) return fail(400, 'owner must be a valid Solana wallet address.')
  const holdings = await read(owner)
  if (holdings === TOO_BIG) {
    return fail(422, 'This wallet holds too many tokens to list here (usually a trading bot).')
  }
  if (!holdings) return fail(502, 'Could not load the wallet right now. Try again in a moment.')
  return ok(holdings)
}
