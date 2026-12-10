import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { BarksScreen } from '@/features/barkley/screens/barks-screen'

export default function Barks() {
  // Barks is a tab root now. The tokens you hold are checked for changes, not only your favorites.
  const { account } = useMobileWallet()
  const holdings = useWalletHoldings(account?.address ?? null)
  const walletMints = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
  return <BarksScreen showBack={false} walletMints={walletMints} />
}
