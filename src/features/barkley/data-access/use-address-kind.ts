// Asks the chain who owns an address, so a pasted wallet opens as a wallet and not as an unknown token.
import { address as toAddress } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { addressKind } from '@/features/barkley/util/address-kind'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

/** Only the owner is read: a zero-length data slice keeps a big account from coming over the wire. */
export function useAddressKind(address: string | null, enabled: boolean) {
  return useQuery({
    enabled: enabled && !!address,
    queryFn: async () => {
      const { value } = await mainnetRpc
        .getAccountInfo(toAddress(address ?? ''), { dataSlice: { length: 0, offset: 0 }, encoding: 'base64' })
        .send()
      return addressKind(value?.owner ?? null)
    },
    queryKey: ['barkley', 'address-kind', address],
    // Who owns an account does not change.
    staleTime: Infinity,
  })
}
