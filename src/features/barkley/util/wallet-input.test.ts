import { describe, expect, it } from 'vitest'

import { isSkrName, isWalletAddress, parseWalletInput, walletInputHint } from '@/features/barkley/util/wallet-input'

const ADDRESS = '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9'

describe('isWalletAddress', () => {
  it('takes a base58 address, with surrounding spaces', () => {
    expect(isWalletAddress(ADDRESS)).toBe(true)
    expect(isWalletAddress(`  ${ADDRESS}  `)).toBe(true)
  })
  it('rejects anything that is not one', () => {
    expect(isWalletAddress('alice.skr')).toBe(false)
    expect(isWalletAddress('short')).toBe(false)
    // 0, O, I and l are not in the base58 alphabet.
    expect(isWalletAddress('0OIl'.padEnd(32, 'a'))).toBe(false)
  })
})

describe('isSkrName', () => {
  it('takes one .skr label in any case', () => {
    expect(isSkrName('alice.skr')).toBe(true)
    expect(isSkrName('Alice.SKR')).toBe(true)
    expect(isSkrName(' bark-ley.skr ')).toBe(true)
  })
  it('rejects a bare label, a subdomain, a doubled suffix and another TLD', () => {
    expect(isSkrName('alice')).toBe(false)
    expect(isSkrName('a.b.skr')).toBe(false)
    expect(isSkrName('alice.skr.skr')).toBe(false)
    expect(isSkrName('alice.sol')).toBe(false)
    expect(isSkrName('.skr')).toBe(false)
  })
})

describe('parseWalletInput', () => {
  it('tells an address from a name and lowercases the name', () => {
    expect(parseWalletInput(ADDRESS)).toEqual({ address: ADDRESS, kind: 'address' })
    expect(parseWalletInput(' Alice.SKR ')).toEqual({ kind: 'skr', name: 'alice.skr' })
  })
  it('answers null for everything else', () => {
    expect(parseWalletInput('')).toBeNull()
    expect(parseWalletInput('bonk')).toBeNull()
  })
})

describe('walletInputHint', () => {
  it('stays silent for an empty field and for something it can look up', () => {
    expect(walletInputHint('')).toBeNull()
    expect(walletInputHint('   ')).toBeNull()
    expect(walletInputHint(ADDRESS)).toBeNull()
    expect(walletInputHint('alice.skr')).toBeNull()
  })
  it('names the one name service it knows', () => {
    expect(walletInputHint('alice.sol')).toBe('Barkley only knows .skr names, not .sol.')
  })
  it('says what to type otherwise', () => {
    expect(walletInputHint('alice')).toBe('Paste a wallet address, or type a name like alice.skr')
  })
})
