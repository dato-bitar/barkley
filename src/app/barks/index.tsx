import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { AlertsScreen } from '@/features/barkley/screens/alerts-screen'

export default function Alerts() {
  // Alerts is a tab root. The tokens you hold are watched too, not only your favorites.
  const { account } = useMobileWallet()
  const holdings = useWalletHoldings(account?.address ?? null)
  const walletMints = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
  return (
    <AlertsScreen
      onRetryWallet={() => void holdings.refetch()}
      walletFailed={!!account && holdings.isError}
      walletLoading={!!account && holdings.isPending}
      walletMints={walletMints}
    />
  )
}
