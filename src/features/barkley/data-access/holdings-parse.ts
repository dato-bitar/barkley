// Reads the proxy's `/v1/holdings` answer (API-REQUESTS K and K2). One unreadable entry never empties the
// whole wallet, and a field the server does not send yet stays absent instead of being invented.
import type {
  Holding,
  HoldingsView,
  SolBalance,
  TokenAccountRef,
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
    amount,
    decimals: finite(item.decimals),
    mint,
    programId: text(item.programId),
    rawAmount: baseUnits(item.rawAmount),
  }
}

/** An approval from the proxy's `approvals` list, or one carried on a token entry itself (K2). */
function approvalOf(entry: unknown, fallbackMint: string | null = null): TokenApproval | null {
  if (!isRecord(entry)) return null
  const mint = text(entry.mint) ?? fallbackMint
  const account = text(entry.tokenAccount) ?? text(entry.account)
  const delegate = text(entry.delegate)
  if (mint === null || account === null || delegate === null) return null
  const approved = finite(entry.approvedAmount) ?? finite(entry.delegatedAmount)
  return {
    account,
    amount: approved !== null && approved > 0 ? approved : null,
    delegate,
    mint,
    programId: text(entry.programId),
    unlimited: entry.unlimited === true,
  }
}

function accountRefOf(entry: unknown): TokenAccountRef | null {
  if (!isRecord(entry)) return null
  const account = text(entry.account) ?? text(entry.tokenAccount)
  return account === null ? null : { account, programId: text(entry.programId) }
}

function readAll<T>(list: unknown, read: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(list)) return []
  return list.flatMap((entry) => {
    const value = read(entry)
    return value === null ? [] : [value]
  })
}

/** Approvals from the dedicated list, then any the token entries carry; one account is never listed twice. */
function delegationsOf(data: Record<string, unknown>, items: readonly unknown[]): TokenApproval[] {
  const listed = readAll(data.approvals, (entry) => approvalOf(entry))
  const seen = new Set(listed.map((approval) => approval.account))
  const extra = readAll(items, (item) => (isRecord(item) ? approvalOf(item, text(item.mint)) : null)).filter(
    (approval) => !seen.has(approval.account),
  )
  return [...listed, ...extra]
}

/** `solBalance` is what the proxy sends today; `sol: { amount, priceUsd }` is request K2. */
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
    delegations: delegationsOf(data, data.items),
    emptyAccounts: readAll(data.emptyAccounts, accountRefOf),
    items: readAll(data.items, holdingOf),
    sol: solOf(data),
    truncated: data.truncated === true,
  }
}
