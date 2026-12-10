// Switching accounts goes through the wallet app, so it can fail and it must never run twice at once.
// Shared by the side drawer and the Wallet page's switch sheet, so both behave the same.
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'

import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'

export function useSelectAccount(onDone?: () => void) {
  const { account, accounts, connect, disconnect, store } = useMobileWallet()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** One wallet round trip at a time: a second tap would open a second wallet session and fail. */
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone?.()
    } catch (caught: unknown) {
      setError(walletConnectErrorText(caught))
    } finally {
      setBusy(false)
    }
  }

  /** The wallet authorized several accounts: picking one makes it the selected account of that authorization. */
  const select = (address: Address) =>
    run(async () => {
      const auth = await store.fetch()
      const next = auth?.accounts.find((item) => item.address === address)
      if (!auth || !next) throw new Error('This account is no longer authorized.')
      await store.persist({ ...auth, selectedAccount: next })
    })

  return {
    account,
    accounts: accounts ?? [],
    busy,
    connectOther: () => void run(connect),
    error,
    select: (address: Address) => void select(address),
    signOut: () => void run(disconnect),
  }
}
