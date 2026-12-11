// The start page shows one skeleton until every block has its first answer, then all of it at once.
// Same queries as the blocks themselves, so nothing is fetched twice.
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useState } from 'react'

import { useRadar, useTokenReports } from './use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from './use-wallet-holdings'

/**
 * Right after launch the wallet is not known yet: the stored authorization is read asynchronously.
 * Until then "no wallet" and "wallet still loading" look the same, so the page waits for the answer.
 */
const WALLET_WAIT_MS = 3000

function useWalletKnown(): boolean {
  const { store } = useMobileWallet()
  const [known, setKnown] = useState(false)
  useEffect(() => {
    let active = true
    // A stored wallet that cannot be read in time counts as none, rather than a skeleton that never ends.
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), WALLET_WAIT_MS))
    void Promise.race([store.fetch(), timeout])
      .catch(() => null)
      .finally(() => {
        if (active) setKnown(true)
      })
    return () => {
      active = false
    }
  }, [store])
  return known
}

export function useHomeLoading(): boolean {
  const known = useWalletKnown()
  const { account } = useMobileWallet()
  const holdings = useWalletHoldings(account?.address ?? null)
  const mints = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
  const reports = useTokenReports(mints)
  const radar = useRadar('new')
  // `isLoading` is a first load only: a refresh behind data on screen never brings the skeleton back.
  return !known || holdings.isLoading || reports.isLoading || radar.isLoading
}
