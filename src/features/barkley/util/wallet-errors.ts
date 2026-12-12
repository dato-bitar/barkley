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

const TIMEOUT_TEXT = ['timeoutexception', 'timed out']
const RAW_WALLET_TEXT = /java\.|exception|jsonrpc/

/**
 * A sign request that went wrong inside the wallet. A wallet that never answered, or any raw exception it
 * threw, becomes one sentence; null leaves Barkley's own sentences (a failed simulation) to the caller.
 */
export function walletActionErrorText(error: unknown): string | null {
  const message = errorMessage(error).toLowerCase()
  if (TIMEOUT_TEXT.some((part) => message.includes(part)))
    return 'Your wallet did not answer in time. Open it and try again.'
  if (RAW_WALLET_TEXT.test(message)) return 'Your wallet sent back an error. Try again.'
  return null
}

/** One friendly sentence for the user, whatever the wallet threw. */
export function walletConnectErrorText(error: unknown): string {
  if (isWalletCancelled(error)) return 'You closed the wallet before it was done. Nothing was signed.'
  if (isWalletMissing(error)) return 'No wallet app on this phone. Install one, then try again.'
  return 'Barkley could not reach your wallet. Try again.'
}

/**
 * The wallet holds so many token accounts that the server will not list them (API.md: 422, around
 * 2,000 accounts, almost always a trading bot). It will not get smaller, so the screen says what is
 * the matter and offers no "Try again".
 */
export function isWalletTooBig(error: unknown): boolean {
  return !!error && typeof error === 'object' && 'status' in error && (error as { status: unknown }).status === 422
}

export const WALLET_TOO_BIG_TEXT = 'This wallet holds too many tokens to list here.'

/**
 * The wallet authorized us but never answered the sign-in request: an older wallet without
 * Sign in with Solana. Then connecting plainly is the right fallback, not an error screen.
 */
export function isSignInUnsupported(error: unknown): boolean {
  return errorMessage(error).toLowerCase().includes('sign in result not retrieved')
}
