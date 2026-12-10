// One sentence for people, never a code: every error the screens show goes through here.

const FALLBACK = 'Something went wrong. Try again.'
const OFFLINE = 'No connection. Check your internet and try again.'
const RPC_DOWN = 'The Solana network did not answer. Try again in a moment.'
const SOLANA_OTHER = 'Something went wrong on the Solana network. Try again in a moment.'

/** @solana/errors codes 8100000–8199999 are RPC transport errors (HTTP status, forbidden header). */
const RPC_TRANSPORT_MIN = 8_100_000
const RPC_TRANSPORT_MAX = 8_199_999

function rawMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  if (typeof error === 'string') return error
  return ''
}

function solanaCode(error: unknown, message: string): number | null {
  const context =
    error && typeof error === 'object' && 'context' in error ? (error as { context?: unknown }).context : null
  const fromContext =
    context && typeof context === 'object' && '__code' in context
      ? Number((context as { __code: unknown }).__code)
      : Number.NaN
  if (Number.isFinite(fromContext)) return fromContext
  const match = /^Solana error #(\d+)/.exec(message)
  return match ? Number(match[1]) : null
}

export function formatError(error: unknown): string {
  const message = rawMessage(error).trim()
  const code = solanaCode(error, message)
  if (code !== null) return code >= RPC_TRANSPORT_MIN && code <= RPC_TRANSPORT_MAX ? RPC_DOWN : SOLANA_OTHER
  if (/failed to fetch|network request failed|networkerror/i.test(message)) return OFFLINE
  return message.length > 0 ? message : FALLBACK
}
