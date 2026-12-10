const ADDRESS = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const EXACT_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

// Addresses that appear in links but are never the token the user means.
const IGNORED = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL (common quote token in swap links)
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC (common quote token in swap links)
])

export function isTokenAddress(value: string): boolean {
  return EXACT_ADDRESS.test(value)
}

/**
 * Pulls a token mint out of whatever the user scanned or pasted:
 * a bare address, a `solana:` URI, or a link from pump.fun, Jupiter, DexScreener, Birdeye, Solscan, etc.
 * Returns null when the input is a search term instead.
 */
export function parseTokenInput(raw: string): string | null {
  const input = raw.trim()
  if (isTokenAddress(input)) return input

  let candidates: string[] = [...(input.match(ADDRESS) ?? [])]
  try {
    const url = new URL(input)
    // Solana Pay transfer links carry the token in `spl-token`.
    const splToken = url.searchParams.get('spl-token')
    if (splToken && isTokenAddress(splToken)) return splToken
    // Jupiter swap links look like /swap/SOL-<mint>; prefer the output side.
    const outputMint = url.searchParams.get('outputMint')
    if (outputMint && isTokenAddress(outputMint)) return outputMint
    candidates = [...(url.pathname.match(ADDRESS) ?? []), ...candidates]
  } catch {
    // Not a URL; fall through to the raw matches.
  }

  const meaningful = candidates.filter((c) => !IGNORED.has(c))
  return meaningful.at(-1) ?? candidates[0] ?? null
}
