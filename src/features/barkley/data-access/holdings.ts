// The shape of a wallet as the app reads it from the proxy (`GET /v1/holdings`, API-REQUESTS K and K2).
// Types only, so the parser and the query hook can import them without importing each other.

export interface Holding {
  mint: string
  /** Human-readable balance (already divided by decimals). */
  amount: number
  /** The token account holding it. Absent until the server sends it (K2); then actions can use it. */
  account?: string | null
  /** Token or Token-2022, whichever program owns the account. Absent when the server does not say. */
  programId?: string | null
  /** Base units as the chain stores them, needed to burn exactly the balance. Absent when not sent. */
  rawAmount?: bigint | null
  decimals?: number | null
}

/** Someone else may move this token account's tokens without your signature (an SPL approval). */
export interface TokenApproval {
  mint: string
  account: string
  programId: string | null
  /** The address allowed to spend. */
  delegate: string
  /** Approved amount in human-readable units; null when unknown. Meaningless when `unlimited`. */
  amount: number | null
  /** "Approve unlimited" (u64::MAX): say "all of it", never a 20-digit number. */
  unlimited: boolean
}

export interface TokenAccountRef {
  account: string
  programId: string | null
}

export interface SolBalance {
  amount: number
  /** Null until the server prices SOL (K2); until then SOL stays out of the total. */
  priceUsd: number | null
}

export interface HoldingsView {
  items: Holding[]
  /** Null when the server could not read the SOL balance this time. */
  sol: SolBalance | null
  delegations: TokenApproval[]
  /** Token accounts with nothing in them; empty while the server does not list them. */
  emptyAccounts: TokenAccountRef[]
  /** True when the wallet holds more tokens than the server was willing to list. */
  truncated: boolean
}
