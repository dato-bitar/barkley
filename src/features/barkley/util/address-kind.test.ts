import { describe, expect, it } from 'vitest'

import { addressKind, SYSTEM_PROGRAM } from '@/features/barkley/util/address-kind'

describe('addressKind', () => {
  it('calls an account the System Program owns a wallet', () => {
    expect(addressKind(SYSTEM_PROGRAM)).toBe('wallet')
  })

  it('leaves token mints and program accounts alone', () => {
    expect(addressKind('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')).toBe('other')
    expect(addressKind('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')).toBe('other')
  })

  it('does not guess when the account does not exist', () => {
    expect(addressKind(null)).toBe('other')
  })
})
