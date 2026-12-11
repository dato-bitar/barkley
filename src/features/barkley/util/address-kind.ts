// What a bare address is. A mint and a wallet are both base58, so the string cannot say (parse-scan.ts);
// the account's owner program can. Asked only after CoinGecko did not know the address as a token.

/** Owns every plain wallet: an account that holds SOL and nothing else. */
export const SYSTEM_PROGRAM = '11111111111111111111111111111111'

export type AddressKind = 'wallet' | 'other'

/** A wallet when the System Program owns the account. A missing account is not called a wallet: it may be a typo. */
export function addressKind(owner: string | null): AddressKind {
  return owner === SYSTEM_PROGRAM ? 'wallet' : 'other'
}
