// The shape of a wallet as the app reads it from the proxy (`GET /v1/holdings`, API.md, request K2).
// The field names are the server's own, so the contract can be read next to the parser.
// Types only, so the parser and the query hook can import them without importing each other.

export interface Holding {
  mint: string
  /** Human-readable balance over all accounts of this mint (already divided by decimals). */
  amount: number
  /** How many token accounts hold this mint. The account fields below describe the biggest one. */
  accounts: number
  /** The account with the largest balance. Null when the server could not name it. */
  account: string | null
  /** Token or Token-2022, whichever program owns that account. */
  programId: string | null
  /** That account's balance in base units (a u64 does not fit in a JS number). */
  rawAmount: bigint | null
  decimals: number | null
}

/** Someone else may move this token account's tokens without your signature (an SPL approval). */
export interface TokenApproval {
  mint: string
  /** The token account the approval sits on. One row per account, never per mint. */
  tokenAccount: string
  programId: string | null
  /** The address allowed to spend. */
  delegate: string
  /** Approved amount in human-readable units; null when unknown. Meaningless when `unlimited`. */
  approvedAmount: number | null
  /** "Approve unlimited" (u64::MAX): say "all of it", never a 20-digit number. */
  unlimited: boolean
  /** What the delegate could take right now. Null when the server could not read it. */
  balance: number | null
  /** Frozen by the issuer. The approval applies again as soon as it is thawed. */
  frozen: boolean
}

/** A token account with nothing in it. Closing one pays its rent back. */
export interface EmptyAccount {
  account: string
  programId: string | null
  mint: string | null
  /** SOL that comes back when it is closed, worked out by the server. Null when it did not say. */
  rentSol: number | null
  /** False when the token program would refuse to close it right now. Frozen ones are closable. */
  closable: boolean
}

export interface SolBalance {
  amount: number
  /** Null while the server has no SOL price; then SOL stays out of the total. */
  priceUsd: number | null
}

export interface HoldingsView {
  items: Holding[]
  /** Null when the server could not read the SOL balance this time. */
  sol: SolBalance | null
  approvals: TokenApproval[]
  /** True when the wallet has more approvals than the server listed. */
  approvalsTruncated: boolean
  emptyAccounts: EmptyAccount[]
  /** What every closable empty account pays back together, the ones beyond the list included. */
  emptyAccountsRentSol: number | null
  emptyAccountsTruncated: boolean
  /** True when the wallet holds more tokens than the server was willing to list. */
  truncated: boolean
}
