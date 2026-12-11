// What a scanned code (or a pasted line) means: a token to report on, or a wallet to look through.
// A bare address stays a token, exactly as the search field has always read it — a mint and a wallet are both
// base58 and nothing in the string tells them apart. Only an explicit wallet signal goes to the wallet lookup.
import { isTokenAddress, parseTokenInput } from '@/features/barkley/util/parse-token-input'

export type ScanTarget = { kind: 'token'; mint: string } | { kind: 'wallet'; owner: string }

/** Solana Pay: `solana:<recipient>?amount=1&spl-token=<mint>`. The recipient is a wallet. */
const SOLANA_PAY = /^solana:(?:\/\/)?([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?([^#]*))?$/

/** `spl-token` names the token a Solana Pay link is about; then the link is not about the wallet. */
function splToken(query: string): string | null {
  for (const part of query.split('&')) {
    const split = part.indexOf('=')
    if (split < 0) continue
    if (part.slice(0, split).toLowerCase() !== 'spl-token') continue
    const value = decodeURIComponent(part.slice(split + 1))
    if (isTokenAddress(value)) return value
  }
  return null
}

/** Null when the code is neither: then the page says so instead of opening the wrong page. */
export function parseScan(raw: string): ScanTarget | null {
  const input = raw.trim()
  if (!input) return null

  const pay = SOLANA_PAY.exec(input)
  if (pay) {
    const mint = splToken(pay[2] ?? '')
    return mint ? { kind: 'token', mint } : { kind: 'wallet', owner: pay[1] }
  }

  const mint = parseTokenInput(input)
  return mint ? { kind: 'token', mint } : null
}
