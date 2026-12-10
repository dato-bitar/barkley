import { WalletScreen } from '@/features/barkley/screens/wallet-screen'

export default function Wallet() {
  // The screen draws its own stage up under the status bar, so there is no SafeAreaView around it.
  return <WalletScreen />
}
