// Wallet connection goes wrong in three ways the user can act on. Everything else gets one plain sentence.
// No codes, no stack traces (FRONTEND-PLAN §10: "Fehler = was ist passiert, was ist sicher, Try again, kein Code").
const CANCELLED_CODES = new Set(['ERROR_ASSOCIATION_CANCELLED', 'ERROR_SESSION_CLOSED', 'ERROR_SESSION_TIMEOUT'])
const CANCELLED_TEXT = ['CancellationException', 'cancelled by user', 'canceled by user', 'declined']
const NOT_FOUND_CODES = new Set(['ERROR_WALLET_NOT_FOUND', 'ERROR_BROWSER_NOT_SUPPORTED'])

function errorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) return String((error as { code: unknown }).code)
  return ''
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) return String((error as { message: unknown }).message)
  return typeof error === 'string' ? error : ''
}

export function isWalletCancelled(error: unknown): boolean {
  const code = errorCode(error)
  if (CANCELLED_CODES.has(code)) return true
  const message = errorMessage(error).toLowerCase()
  return CANCELLED_TEXT.some((part) => message.includes(part.toLowerCase()))
}

export function isWalletMissing(error: unknown): boolean {
  if (NOT_FOUND_CODES.has(errorCode(error))) return true
  return errorMessage(error).toLowerCase().includes('no wallet')
}

/** One friendly sentence for the user, whatever the wallet threw. */
export function walletConnectErrorText(error: unknown): string {
  if (isWalletCancelled(error)) return 'You closed the wallet before it was done. Nothing was signed.'
  if (isWalletMissing(error)) return 'No wallet app on this phone. Install one, then try again.'
  return 'Barkley could not reach your wallet. Try again.'
}

/**
 * The wallet authorized us but never answered the sign-in request: an older wallet without
 * Sign in with Solana. Then connecting plainly is the right fallback, not an error screen.
 */
export function isSignInUnsupported(error: unknown): boolean {
  return errorMessage(error).toLowerCase().includes('sign in result not retrieved')
}

/** Looking up a .skr name fails for its own reasons; the user should hear which. */
export function skrLookupErrorText(error: unknown): string {
  const message = errorMessage(error).toLowerCase()
  if (message.includes('nft')) return 'That name is wrapped as an NFT, which Barkley cannot read yet.'
  return 'Barkley could not look that name up. Check the spelling, or try again.'
}
