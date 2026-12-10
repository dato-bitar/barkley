// Reads a wallet's token accounts (the RPC's jsonParsed answer) once into plain records, and derives from them what
// the wallet page shows: holdings per token, open approvals, and empty accounts that "clean up" can close.
import { isSolanaAddress } from '../http'
import type { EmptyTokenAccount, Holding, TokenApproval } from '../risk/types'

const LAMPORTS_PER_SOL = 1_000_000_000
// u64::MAX base units: what wallets write for "approve unlimited".
const U64_MAX = '18446744073709551615'
const MAX_DECIMALS = 255
export const MAX_LISTED = 100

/** One token account, validated. Amounts are human-readable (divided by decimals) unless named raw. */
export interface TokenAccount {
  account: string
  programId: string
  mint: string
  amount: number
  /** Exact base units as text: u64 does not fit a JavaScript number. */
  rawAmount: string
  decimals: number
  delegate: string | null
  delegatedAmount: number
  unlimited: boolean
  frozen: boolean
  /** SOL locked as rent in the account; closing it returns this to the owner. */
  rentSol: number
  /** The owner can close it: no foreign close authority, nothing withheld or encrypted left (see closeBlocked). */
  closable: boolean
}

interface ParsedTokenAccount {
  pubkey?: unknown
  account?: {
    lamports?: unknown
    data?: {
      parsed?: {
        info?: {
          mint?: unknown
          state?: unknown
          closeAuthority?: unknown
          extensions?: unknown
          tokenAmount?: { uiAmountString?: unknown; amount?: unknown; decimals?: unknown }
          delegate?: unknown
          delegatedAmount?: { uiAmountString?: unknown; amount?: unknown }
        }
      }
    }
  } | null
}

const U64_MAX_BIG = BigInt(U64_MAX)

/** Base units as the RPC writes them: no leading zeros, at most u64::MAX. */
function isRawAmount(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9]\d{0,19})$/.test(value) && BigInt(value) <= U64_MAX_BIG
}

// Encrypted balances the server cannot read: CloseAccount fails while they are not zero.
const CONFIDENTIAL_EXTENSIONS = new Set(['confidentialTransferAccount', 'confidentialTransferFeeAmount'])

/**
 * Token-2022 extensions that make CloseAccount fail (checked against the token-2022 program source, 10.12.2026):
 * withheld transfer fees, and confidential balances. Frozen does NOT block closing, in neither program. When in
 * doubt (unreadable value), the account counts as blocked: a failed close costs the user a fee and trust.
 */
function closeBlocked(extensions: unknown): boolean {
  if (!Array.isArray(extensions)) return false
  return extensions.some((e: { extension?: unknown; state?: { withheldAmount?: unknown } } | null) => {
    if (typeof e?.extension === 'string' && CONFIDENTIAL_EXTENSIONS.has(e.extension)) return true
    if (e?.extension !== 'transferFeeAmount') return false
    const withheld = Number(e.state?.withheldAmount)
    return !Number.isFinite(withheld) || withheld > 0
  })
}

export function readTokenAccount(entry: unknown, programId: string, owner: string): TokenAccount | null {
  const { pubkey, account } = (entry as ParsedTokenAccount | null) ?? {}
  const info = account?.data?.parsed?.info
  const mint = info?.mint
  const rawAmount = info?.tokenAmount?.amount
  const decimals = info?.tokenAmount?.decimals
  const amount = Number(info?.tokenAmount?.uiAmountString)
  if (!isSolanaAddress(pubkey) || !isSolanaAddress(mint) || !isRawAmount(rawAmount)) return null
  if (!Number.isInteger(decimals) || (decimals as number) < 0 || (decimals as number) > MAX_DECIMALS) return null
  if (!Number.isFinite(amount) || amount < 0) return null
  const delegatedAmount = Number(info?.delegatedAmount?.uiAmountString)
  const hasDelegate = isSolanaAddress(info?.delegate) && Number.isFinite(delegatedAmount) && delegatedAmount > 0
  const frozen = info?.state === 'frozen'
  const closeAuthority = info?.closeAuthority
  const lamports = Number(account?.lamports)
  return {
    account: pubkey,
    programId,
    mint,
    amount: rawAmount === '0' ? 0 : amount,
    rawAmount,
    decimals: decimals as number,
    delegate: hasDelegate ? (info?.delegate as string) : null,
    delegatedAmount: hasDelegate ? delegatedAmount : 0,
    unlimited: hasDelegate && info?.delegatedAmount?.amount === U64_MAX,
    frozen,
    rentSol: Number.isFinite(lamports) && lamports > 0 ? lamports / LAMPORTS_PER_SOL : 0,
    closable: (closeAuthority == null || closeAuthority === owner) && !closeBlocked(info?.extensions),
  }
}

/**
 * One entry per token with the total over all its accounts, largest first. The account fields describe the account
 * holding the most, which is the one "revoke" acts on; every account is also listed in approvals / emptyAccounts.
 */
export function holdingsOf(accounts: readonly TokenAccount[]): { items: Holding[]; truncated: boolean } {
  const byMint = new Map<string, TokenAccount[]>()
  for (const a of accounts) if (a.amount > 0) byMint.set(a.mint, [...(byMint.get(a.mint) ?? []), a])
  const items = [...byMint.entries()].map(([mint, list]): Holding => {
    const [largest] = [...list].sort((a, b) => b.amount - a.amount || a.account.localeCompare(b.account)) as [
      TokenAccount,
    ]
    return {
      mint,
      amount: list.reduce((sum, a) => sum + a.amount, 0),
      accounts: list.length,
      account: largest.account,
      programId: largest.programId,
      rawAmount: largest.rawAmount,
      decimals: largest.decimals,
      delegate: largest.delegate,
      delegatedAmount: largest.delegatedAmount,
      unlimited: largest.unlimited,
    }
  })
  items.sort((a, b) => b.amount - a.amount || a.mint.localeCompare(b.mint))
  return { items: items.slice(0, MAX_LISTED), truncated: items.length > MAX_LISTED }
}

/**
 * Someone else may spend from this token account (an "approval", e.g. left behind by a drainer site). Listed per
 * account and also for empty accounts: the delegate can take whatever arrives later, up to the approved amount.
 * Money at stake now first, then unlimited approvals, then the largest approved amount.
 */
export function approvalsOf(accounts: readonly TokenAccount[]): { approvals: TokenApproval[]; truncated: boolean } {
  const approvals = accounts
    .filter((a) => a.delegate !== null)
    .map((a): TokenApproval => ({
      mint: a.mint,
      tokenAccount: a.account,
      programId: a.programId,
      delegate: a.delegate as string,
      approvedAmount: a.delegatedAmount,
      unlimited: a.unlimited,
      balance: a.amount,
      // A frozen account cannot move tokens until its issuer thaws it — then the approval applies again.
      frozen: a.frozen,
    }))
    .sort((a, b) => {
      const funded = Number(b.balance > 0) - Number(a.balance > 0)
      const unlimited = Number(b.unlimited) - Number(a.unlimited)
      return funded || unlimited || b.approvedAmount - a.approvedAmount || a.tokenAccount.localeCompare(b.tokenAccount)
    })
  return { approvals: approvals.slice(0, MAX_LISTED), truncated: approvals.length > MAX_LISTED }
}

/** Empty accounts for "clean up": closable ones first, most SOL back first. The total counts every closable one. */
export function emptyAccountsOf(accounts: readonly TokenAccount[]): {
  emptyAccounts: EmptyTokenAccount[]
  truncated: boolean
  rentSol: number
} {
  const empty = accounts
    .filter((a) => a.rawAmount === '0')
    .map(({ account, programId, mint, rentSol, closable }) => ({ account, programId, mint, rentSol, closable }))
    .sort(
      (a, b) => Number(b.closable) - Number(a.closable) || b.rentSol - a.rentSol || a.account.localeCompare(b.account),
    )
  const rentSol = empty.filter((a) => a.closable).reduce((sum, a) => sum + a.rentSol, 0)
  return { emptyAccounts: empty.slice(0, MAX_LISTED), truncated: empty.length > MAX_LISTED, rentSol }
}
