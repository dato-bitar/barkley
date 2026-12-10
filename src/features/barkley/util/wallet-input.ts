// What the user typed into "…or check any wallet or .skr name": an address, a .skr name, or neither.
const EXACT_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
/** A single `.skr` label. Subdomains and other TLDs are not `.skr` names (see @solana-mobile/skr-domain). */
const SKR_NAME = /^[a-z0-9][a-z0-9-]*\.skr$/

export type WalletTarget = { kind: 'address'; address: string } | { kind: 'skr'; name: string }

export function isWalletAddress(value: string): boolean {
  return EXACT_ADDRESS.test(value.trim())
}

/** True for "alice.skr" and "Alice.SKR", false for "alice", "a.b.skr" and "alice.sol". */
export function isSkrName(value: string): boolean {
  return SKR_NAME.test(value.trim().toLowerCase())
}

/** "alice.skr" → "alice.skr"; trims and lowercases, so the name is one key for one wallet. */
export function normalizeSkrInput(value: string): string {
  return value.trim().toLowerCase()
}

/** Null while the input is still too short or not one of the two things we can look up. */
export function parseWalletInput(raw: string): WalletTarget | null {
  const input = raw.trim()
  if (isWalletAddress(input)) return { address: input, kind: 'address' }
  if (isSkrName(input)) return { kind: 'skr', name: normalizeSkrInput(input) }
  return null
}

/** What to say while the input is not yet something Barkley can look up. */
export function walletInputHint(raw: string): string | null {
  const input = raw.trim()
  if (input.length === 0) return null
  if (parseWalletInput(input)) return null
  if (input.toLowerCase().endsWith('.sol')) return 'Barkley only knows .skr names, not .sol.'
  return 'Paste a wallet address, or type a name like alice.skr'
}
