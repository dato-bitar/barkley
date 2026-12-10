// Wallet token balances, SOL balance and token approvals (request K). The app used to ask the public Solana RPC itself, which rate-limits hard and
// refuses browser origins; through the proxy it uses our private RPC instead. The owner address is never logged.
import { fail, isSolanaAddress, ok } from '../http'
import { readJsonCapped } from '../limits'
import type { TokenApproval, WalletHoldings } from '../risk/types'

export type { Holding, TokenApproval, WalletHoldings } from '../risk/types'

const TOKEN_PROGRAMS = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // Token-2022
] as const
const MAX_ITEMS = 100
const LAMPORTS_PER_SOL = 1_000_000_000
// u64::MAX base units: what wallets write for "approve unlimited".
const U64_MAX = '18446744073709551615'
const RPC_TIMEOUT_MS = 8_000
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
}

interface ParsedTokenAccount {
  pubkey?: unknown
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: unknown
          tokenAmount?: { uiAmountString?: unknown }
          delegate?: unknown
          delegatedAmount?: { uiAmountString?: unknown; amount?: unknown }
          state?: unknown
        }
      }
    }
  } | null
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

const positive = (value: unknown): number | null => {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

function addAccount(totals: Map<string, number>, entry: unknown): void {
  const info = (entry as ParsedTokenAccount | null)?.account?.data?.parsed?.info
  const mint = info?.mint
  const amount = positive(info?.tokenAmount?.uiAmountString)
  if (!isSolanaAddress(mint) || amount === null) return
  totals.set(mint, (totals.get(mint) ?? 0) + amount)
}

/**
 * Someone else may spend from this token account (an "approval", e.g. left behind by a drainer site). Listed per
 * account and also for empty accounts: the delegate can take whatever arrives later, up to the approved amount.
 * `balance` is what is at stake right now; the approved amount alone overstates it (approved 1,000, balance 5).
 */
function approvalOf(entry: unknown): TokenApproval | null {
  const { pubkey, account } = (entry as ParsedTokenAccount | null) ?? {}
  const info = account?.data?.parsed?.info
  const approvedAmount = positive(info?.delegatedAmount?.uiAmountString)
  const mint = info?.mint
  const delegate = info?.delegate
  if (!isSolanaAddress(pubkey) || !isSolanaAddress(mint) || !isSolanaAddress(delegate) || approvedAmount === null) {
    return null
  }
  return {
    mint,
    tokenAccount: pubkey,
    delegate,
    approvedAmount,
    unlimited: info?.delegatedAmount?.amount === U64_MAX,
    balance: positive(info?.tokenAmount?.uiAmountString) ?? 0,
    // A frozen account cannot move tokens until its issuer thaws it — then the approval applies again.
    frozen: info?.state === 'frozen',
  }
}

/** Money at stake now first, then unlimited approvals, then the largest approved amount. */
function byRisk(a: TokenApproval, b: TokenApproval): number {
  const funded = Number(b.balance > 0) - Number(a.balance > 0)
  const unlimited = Number(b.unlimited) - Number(a.unlimited)
  return funded || unlimited || b.approvedAmount - a.approvedAmount || a.tokenAccount.localeCompare(b.tokenAccount)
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
    const [token, token2022, solBalance] = await Promise.all([
      accountsOf(options, owner, TOKEN_PROGRAMS[0]),
      accountsOf(options, owner, TOKEN_PROGRAMS[1]),
      // A missing SOL balance is shown as unknown; a missing token list would make the whole answer wrong.
      solBalanceOf(options, owner),
    ])
    if (token === TOO_BIG || token2022 === TOO_BIG) return TOO_BIG
    if (!token || !token2022) return null
    const accounts = [...token, ...token2022]
    const totals = new Map<string, number>()
    for (const entry of accounts) addAccount(totals, entry)
    const sorted = [...totals.entries()]
      .map(([mint, amount]) => ({ mint, amount }))
      .sort((a, b) => b.amount - a.amount || a.mint.localeCompare(b.mint))
    const approvals = accounts
      .map(approvalOf)
      .filter((a): a is TokenApproval => a !== null)
      .sort(byRisk)
    const value: WalletHoldings = {
      owner,
      solBalance,
      items: sorted.slice(0, MAX_ITEMS),
      approvals: approvals.slice(0, MAX_ITEMS),
      approvalsTruncated: approvals.length > MAX_ITEMS,
      truncated: sorted.length > MAX_ITEMS,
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
