import { describe, expect, it } from 'vitest'

import { formatError } from '@/features/wallet/util/format-error'

describe('formatError', () => {
  it('turns a Solana RPC transport error into a sentence', () => {
    const error = Object.assign(
      new Error('Solana error #8100002; Decode this error by running `npx @solana/errors decode -- 8100002 aGVhZGVycz0'),
      { context: { __code: 8100002 } },
    )
    expect(formatError(error)).toBe('The Solana network did not answer. Try again in a moment.')
  })

  it('recognises an encoded Solana error by its text alone', () => {
    expect(formatError(new Error('Solana error #7050001; Decode this error by running `npx @solana/errors decode'))).toBe(
      'Something went wrong on the Solana network. Try again in a moment.',
    )
  })

  it('names a missing connection plainly', () => {
    expect(formatError(new TypeError('Failed to fetch'))).toBe('No connection. Check your internet and try again.')
    expect(formatError(new TypeError('Network request failed'))).toBe(
      'No connection. Check your internet and try again.',
    )
  })

  it('keeps a readable message as it is', () => {
    expect(formatError(new Error('CoinGecko is busy. Try again in a minute.'))).toBe(
      'CoinGecko is busy. Try again in a minute.',
    )
  })

  it('never shows an empty or unknown error', () => {
    expect(formatError(null)).toBe('Something went wrong. Try again.')
    expect(formatError('')).toBe('Something went wrong. Try again.')
  })
})
