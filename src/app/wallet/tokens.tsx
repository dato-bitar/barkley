import { address, type Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams } from 'expo-router'

import { WalletTokensScreen } from '@/features/barkley/screens/wallet-tokens-screen'

/** A route param can arrive repeated or not at all, and a bad address must not throw. */
function toAddress(value: string | string[] | undefined): Address | null {
  const first = Array.isArray(value) ? value[0] : value
  try {
    return first ? address(first) : null
  } catch {
    return null
  }
}

export default function WalletTokens() {
  // The wallet on screen, which can be the sample wallet; without a param it is your own.
  const { account } = useMobileWallet()
  const { owner } = useLocalSearchParams<{ owner?: string | string[] }>()
  const target = toAddress(owner) ?? account?.address ?? null
  return <WalletTokensScreen own={!target || target === account?.address} owner={target} />
}
