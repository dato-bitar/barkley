// Wallet token balances (request K). The app used to ask the public Solana RPC itself, which rate-limits hard and
// refuses browser origins; through the proxy it uses our private RPC instead. The owner address is never logged.
import { fail, isSolanaAddress, ok } from '../http'
import { readJsonCapped } from '../limits'
import type { WalletHoldings } from '../risk/types'

export type { Holding, WalletHoldings } from '../risk/types'

const TOKEN_PROGRAMS = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // Token-2022
] as const
const MAX_ITEMS = 100
const RPC_TIMEOUT_MS = 8_000
const CACHE_TTL_MS = 45_000
const CACHE_MAX = 200
// A wallet full of spam tokens can answer with megabytes; parsing that would blow the Worker's CPU limit. Measured:
// 2,000 accounts ≈ 0.9 MB ≈ 3.4 ms to read and parse; a normal wallet has < 100 accounts (≈ 45 KB).
const DEFAULT_MAX_BYTES = 1024 * 1024

export type HoldingsReader = (owner: string) => Promise<WalletHoldings | null>

export interface HoldingsOptions {
  fetch: typeof fetch
  rpcUrl: string
  cache?: Map<string, { expiresAt: number; value: WalletHoldings }>
  maxBytes?: number
}

interface ParsedTokenAccount {
  account?: { data?: { parsed?: { info?: { mint?: unknown; tokenAmount?: { uiAmountString?: unknown } } } } } | null
}

/** One token program's accounts; null when the RPC failed (one retry for rate limits, server errors and timeouts). */
async function accountsOf(options: HoldingsOptions, owner: string, programId: string): Promise<unknown[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await options.fetch(options.rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getTokenAccountsByOwner',
          params: [owner, { programId }, { encoding: 'jsonParsed' }],
        }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      })
      if (!response.ok) {
        console.error('holdings rpc refused', response.status)
        if (response.status === 429 || response.status >= 500) continue
        return null
      }
      const body = (await readJsonCapped(response, options.maxBytes ?? DEFAULT_MAX_BYTES)) as {
        result?: { value?: unknown }
      } | null
      const value = body?.result?.value
      if (!Array.isArray(value)) {
        console.error('holdings rpc unexpected answer', body === null ? 'too big or not JSON' : 'no account list')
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

function addAccount(totals: Map<string, number>, entry: unknown): void {
  const info = (entry as ParsedTokenAccount | null)?.account?.data?.parsed?.info
  const mint = info?.mint
  const amount = Number(info?.tokenAmount?.uiAmountString)
  if (!isSolanaAddress(mint) || !Number.isFinite(amount) || amount <= 0) return
  totals.set(mint, (totals.get(mint) ?? 0) + amount)
}

function remember(options: HoldingsOptions, owner: string, value: WalletHoldings): void {
  const { cache } = options
  if (!cache) return
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
  cache.set(owner, { expiresAt: Date.now() + CACHE_TTL_MS, value })
}

export function createHoldingsReader(options: HoldingsOptions): HoldingsReader {
  return async (owner) => {
    const cached = options.cache?.get(owner)
    if (cached && cached.expiresAt > Date.now()) return cached.value
    const lists = await Promise.all(TOKEN_PROGRAMS.map((program) => accountsOf(options, owner, program)))
    if (lists.some((list) => list === null)) return null
    const totals = new Map<string, number>()
    for (const entry of lists.flat()) addAccount(totals, entry)
    const sorted = [...totals.entries()]
      .map(([mint, amount]) => ({ mint, amount }))
      .sort((a, b) => b.amount - a.amount || a.mint.localeCompare(b.mint))
    const value = { owner, items: sorted.slice(0, MAX_ITEMS), truncated: sorted.length > MAX_ITEMS }
    remember(options, owner, value)
    return value
  }
}

export async function handleHoldings(read: HoldingsReader, owner: string | null): Promise<Response> {
  if (!isSolanaAddress(owner)) return fail(400, 'owner must be a valid Solana wallet address.')
  const holdings = await read(owner)
  if (!holdings) {
    return fail(502, 'Could not load the wallet right now (wallets with thousands of tokens cannot be listed).')
  }
  return ok(holdings)
}
