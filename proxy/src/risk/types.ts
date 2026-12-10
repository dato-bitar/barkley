// Subset of the CoinGecko onchain API (GeckoTerminal) response shapes we rely on.
// Every field is optional/nullable because freshly launched tokens often lack data.

export interface TokenInfoAttributes {
  address: string
  name: string | null
  symbol: string | null
  image_url?: string | null
  coingecko_coin_id?: string | null
  websites?: string[] | null
  twitter_handle?: string | null
  telegram_handle?: string | null
  discord_url?: string | null
  gt_score?: number | null
  gt_verified?: boolean | null
  holders?: {
    count: number | null
    distribution_percentage: { top_10?: string | null } | null
  } | null
  mint_authority?: string | null
  freeze_authority?: string | null
  is_honeypot?: string | null
  developer_holding_percentage?: string | null
}

export interface PoolAttributes {
  address: string
  /**
   * Added by our client from `relationships.base_token` (not an API attribute).
   * Price change and market cap in a pool always describe its BASE token.
   */
  base_token_address?: string | null
  /** Added by our client from `relationships.quote_token`. */
  quote_token_address?: string | null
  name: string
  pool_created_at: string | null
  /** Price of the token we queried, regardless of whether it is the pool's base or quote token. */
  token_price_usd?: string | null
  base_token_price_usd: string | null
  reserve_in_usd: string | null
  price_change_percentage?: { h24?: string | null } | null
  transactions?: { h24?: { buys: number; sells: number } | null } | null
  volume_usd?: { h24?: string | null } | null
  market_cap_usd?: string | null
  fdv_usd?: string | null
}

export type SignalStatus = 'good' | 'warn' | 'bad' | 'unknown'

export type SignalId =
  | 'honeypot'
  | 'mint_authority'
  | 'freeze_authority'
  | 'liquidity'
  | 'top_holders'
  | 'developer_holding'
  | 'pool_age'
  | 'price_crash'
  | 'gt_score'
  | 'coingecko_listed'
  | 'socials'

export interface Signal {
  id: SignalId
  label: string
  status: SignalStatus
  /** Human-readable measured value, e.g. "41%" or "$185,886". */
  value: string | null
  /** One plain-language sentence a crypto beginner understands. */
  detail: string
  /** A `bad` critical signal forces a high-risk verdict on its own. */
  critical: boolean
  weight: number
}

export type RiskLevel = 'low' | 'medium' | 'high'

export interface MarketSnapshot {
  priceUsd: number | null
  priceChange24hPct: number | null
  liquidityUsd: number | null
  /** Raw reserve of the main pool alone (`topPoolAddress`). Change alerts compare this, never the sum. */
  topPoolLiquidityUsd: number | null
  volume24hUsd: number | null
  marketCapUsd: number | null
  topPoolAddress: string | null
  topPoolName: string | null
  tradingSince: string | null
  /** Swaps in the main pool during the last 24 h. */
  buys24h: number | null
  sells24h: number | null
  holdersCount: number | null
}

export interface TokenLinks {
  website: string | null
  twitter: string | null
  telegram: string | null
  discord: string | null
}

/** The well-known, CoinGecko-listed token this one copies by name or symbol. */
export interface ImpersonatedToken {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
}

export interface ReportExtras {
  impersonates?: ImpersonatedToken | null
  /** True once the copycat lookup ran successfully. Listed tokens never need it. */
  impersonationChecked?: boolean
}

export interface RiskReport {
  address: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  risk: RiskLevel
  /** 0 (worst) – 100 (best), computed from all signals with known data. */
  score: number
  /** One sentence, at most 70 characters: the 1–2 main reasons with numbers (for the verdict card). */
  headline: string
  summary: string
  signals: Signal[]
  market: MarketSnapshot
  links: TokenLinks
  /** Set when this unlisted token carries the name or symbol of a listed one. Forces `risk: 'high'`. */
  impersonates: ImpersonatedToken | null
  /**
   * False when nobody checked whether this unlisted token copies a known one (batch, radar, or the lookup failed).
   * Such tokens are capped at `medium`; the UI may mark the verdict as preliminary.
   */
  impersonationChecked: boolean
  sources: { geckoterminal: string; coingecko: string | null }
  attribution: 'Data by CoinGecko API'
  generatedAt: string
}

/** GET /v1/holdings — token balances of a wallet (request K). */
export interface Holding {
  mint: string
  /** Human-readable balance over all accounts of this token (already divided by decimals). */
  amount: number
  /** How many token accounts hold this token; the fields below describe the one holding the most. */
  accounts: number
  /** Token account address (needed to revoke or close). */
  account: string
  /** SPL Token or Token-2022: the program a transaction for this account must use. */
  programId: string
  /** That account's exact base units as text (u64 does not fit a JavaScript number). */
  rawAmount: string
  decimals: number
  /** Who may spend from that account, or null. */
  delegate: string | null
  /** Approved amount (divided by decimals), 0 without a delegate. Meaningless when `unlimited`. */
  delegatedAmount: number
  unlimited: boolean
}

/** A token account with no tokens left: closing it returns its rent in SOL ("clean up"). */
export interface EmptyTokenAccount {
  account: string
  programId: string
  mint: string
  /** SOL the owner gets back when closing it. */
  rentSol: number
  /** False when the owner cannot close it now: frozen, foreign close authority or withheld Token-2022 fees. */
  closable: boolean
}

/**
 * Someone else may spend from this token account (an SPL "approve"). Right now at most `balance` is at risk; later
 * deposits up to `approvedAmount` too. An empty approval list does NOT mean nobody can move the tokens: Token-2022
 * tokens can carry a permanent delegate on the token itself, which is not visible on the account.
 */
export interface TokenApproval {
  mint: string
  tokenAccount: string
  /** SPL Token or Token-2022: the program the revoke transaction must use. */
  programId: string
  /** The address allowed to spend. */
  delegate: string
  /** Approved amount, already divided by decimals. Meaningless when `unlimited`. */
  approvedAmount: number
  /** "Approve unlimited" (u64::MAX): show it as unlimited, not as a 13-digit number. */
  unlimited: boolean
  /** Tokens in this account right now — what the delegate could take immediately. */
  balance: number
  /** Frozen by the token issuer: nothing can move until it is thawed, then the approval applies again. */
  frozen: boolean
}

export interface WalletHoldings {
  owner: string
  /** SOL balance (not lamports) and its USD price from CoinGecko; each null when it could not be read this time. */
  sol: { amount: number | null; priceUsd: number | null }
  /** Same as `sol.amount`; kept for app versions that read it. */
  solBalance: number | null
  /** Largest amount first, empty accounts left out, one entry per token. */
  items: Holding[]
  /** Open approvals per token account, also on empty accounts; money at stake first (max. 100). */
  approvals: TokenApproval[]
  /** True when there were more than 100 approvals and the list was cut. */
  approvalsTruncated: boolean
  /** Empty token accounts, closable ones and the most SOL back first (max. 100). */
  emptyAccounts: EmptyTokenAccount[]
  emptyAccountsTruncated: boolean
  /** SOL that closing every closable empty account returns (all of them, also beyond the 100 listed). */
  emptyAccountsRentSol: number
  /** True when the wallet holds more than 100 tokens and the list was cut. */
  truncated: boolean
}
