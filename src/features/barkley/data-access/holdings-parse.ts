// Reads the proxy's `/v1/holdings` answer field by field, as API.md documents it (request K2).
// One unreadable entry never empties the whole wallet, and a missing field stays null instead of
// being invented: the actions below build real transactions from these numbers.
import type {
  EmptyAccount,
  Holding,
  HoldingsView,
  SolBalance,
  TokenApproval,
} from '@/features/barkley/data-access/holdings'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** A count the server sends; anything else reads as one account, which offers the fewest actions. */
function count(value: unknown): number {
  const number = finite(value)
  return number !== null && Number.isInteger(number) && number > 0 ? number : 1
}

/** Base units as the chain stores them. They can exceed `Number.MAX_SAFE_INTEGER`, so only digits are accepted. */
function baseUnits(value: unknown): bigint | null {
  const digits = typeof value === 'number' && Number.isInteger(value) ? String(value) : text(value)
  return digits !== null && /^\d+$/.test(digits) ? BigInt(digits) : null
}

function holdingOf(item: unknown): Holding | null {
  if (!isRecord(item)) return null
  const mint = text(item.mint)
  const amount = finite(item.amount)
  if (mint === null || amount === null || amount <= 0) return null
  return {
    account: text(item.account),
    accounts: count(item.accounts),
    amount,
    decimals: finite(item.decimals),
    mint,
    programId: text(item.programId),
    rawAmount: baseUnits(item.rawAmount),
  }
}

/** One open approval. Without a mint, an account and a delegate there is nothing to show or revoke. */
function approvalOf(entry: unknown): TokenApproval | null {
  if (!isRecord(entry)) return null
  const mint = text(entry.mint)
  const tokenAccount = text(entry.tokenAccount)
  const delegate = text(entry.delegate)
  if (mint === null || tokenAccount === null || delegate === null) return null
  const approved = finite(entry.approvedAmount)
  return {
    approvedAmount: approved !== null && approved > 0 ? approved : null,
    balance: finite(entry.balance),
    delegate,
    frozen: entry.frozen === true,
    mint,
    programId: text(entry.programId),
    tokenAccount,
    unlimited: entry.unlimited === true,
  }
}

function emptyAccountOf(entry: unknown): EmptyAccount | null {
  if (!isRecord(entry)) return null
  const account = text(entry.account)
  if (account === null) return null
  return {
    account,
    // Only the server knows whether the token program would refuse this one; unsaid means no.
    closable: entry.closable === true,
    mint: text(entry.mint),
    programId: text(entry.programId),
    rentSol: finite(entry.rentSol),
  }
}

function readAll<T>(list: unknown, read: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(list)) return []
  return list.flatMap((entry) => {
    const value = read(entry)
    return value === null ? [] : [value]
  })
}

/** `sol: { amount, priceUsd }` is request K2; `solBalance` is the older field, kept for old servers. */
function solOf(data: Record<string, unknown>): SolBalance | null {
  const sol = isRecord(data.sol) ? data.sol : null
  const amount = finite(sol?.amount) ?? finite(data.solBalance)
  return amount === null ? null : { amount, priceUsd: finite(sol?.priceUsd) }
}

/**
 * The wallet as the app reads it. Null when the answer carries no token list at all: then the server sent
 * something else and the screen must say so instead of showing an empty wallet.
 */
export function parseHoldings(data: unknown): HoldingsView | null {
  if (!isRecord(data) || !Array.isArray(data.items)) return null
  return {
    approvals: readAll(data.approvals, approvalOf),
    approvalsTruncated: data.approvalsTruncated === true,
    emptyAccounts: readAll(data.emptyAccounts, emptyAccountOf),
    emptyAccountsRentSol: finite(data.emptyAccountsRentSol),
    emptyAccountsTruncated: data.emptyAccountsTruncated === true,
    items: readAll(data.items, holdingOf),
    sol: solOf(data),
    truncated: data.truncated === true,
  }
}
