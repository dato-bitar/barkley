import { describe, expect, it } from 'vitest'

import {
  isSignInUnsupported,
  isWalletCancelled,
  isWalletMissing,
  skrLookupErrorText,
  walletConnectErrorText,
} from '@/features/barkley/util/wallet-errors'

function coded(code: string, message = 'something'): Error & { code: string } {
  return Object.assign(new Error(message), { code })
}

describe('isWalletCancelled', () => {
  it('knows the codes the adapter throws when the user backs out', () => {
    expect(isWalletCancelled(coded('ERROR_ASSOCIATION_CANCELLED'))).toBe(true)
    expect(isWalletCancelled(coded('ERROR_SESSION_CLOSED'))).toBe(true)
    expect(isWalletCancelled(coded('ERROR_SESSION_TIMEOUT'))).toBe(true)
  })
  it('also reads the Android exception text', () => {
    expect(isWalletCancelled(new Error('CancellationException: association'))).toBe(true)
    expect(isWalletCancelled(new Error('Local association cancelled by user'))).toBe(true)
  })
  it('does not call every error a cancellation', () => {
    expect(isWalletCancelled(coded('ERROR_WALLET_NOT_FOUND'))).toBe(false)
    expect(isWalletCancelled(null)).toBe(false)
  })
})

describe('isWalletMissing', () => {
  it('knows there is no wallet app to talk to', () => {
    expect(isWalletMissing(coded('ERROR_WALLET_NOT_FOUND'))).toBe(true)
    expect(isWalletMissing(new Error('Found no wallet for this request'))).toBe(true)
    expect(isWalletMissing(coded('ERROR_ASSOCIATION_CANCELLED'))).toBe(false)
  })
})

describe('isSignInUnsupported', () => {
  it('spots the wallet that authorized but never signed', () => {
    expect(isSignInUnsupported(new Error('Sign in result not retrieved.'))).toBe(true)
    expect(isSignInUnsupported(coded('ERROR_ASSOCIATION_CANCELLED'))).toBe(false)
  })
})

describe('walletConnectErrorText', () => {
  it('says what happened and that nothing moved', () => {
    expect(walletConnectErrorText(coded('ERROR_ASSOCIATION_CANCELLED'))).toBe(
      'You closed the wallet before it was done. Nothing was signed.',
    )
    expect(walletConnectErrorText(coded('ERROR_WALLET_NOT_FOUND'))).toBe(
      'No wallet app on this phone. Install one, then try again.',
    )
  })
  it('never leaks a code or a stack trace', () => {
    const text = walletConnectErrorText(new Error('JsonRpcError -32603 at Object.<anonymous>'))
    expect(text).toBe('Barkley could not reach your wallet. Try again.')
  })
})

describe('skrLookupErrorText', () => {
  it('names the one case the package cannot handle', () => {
    expect(skrLookupErrorText(new Error('Name is wrapped as an NFT'))).toBe(
      'That name is wrapped as an NFT, which Barkley cannot read yet.',
    )
  })
  it('otherwise points at the spelling', () => {
    expect(skrLookupErrorText(new Error('fetch failed'))).toBe(
      'Barkley could not look that name up. Check the spelling, or try again.',
    )
  })
})
