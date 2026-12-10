// Two things the Wallet tab needs from the chain: a wallet that proved it is yours, and a .skr name resolved.
import { resolveSkrDomain } from '@solana-mobile/skr-domain'
import type { Address } from '@solana/kit'
import { useMutation } from '@tanstack/react-query'
import { type SignInPayload, type SolanaClusterId, useMobileWallet } from '@wallet-ui/react-native-kit'

import { isSignInUnsupported } from '@/features/barkley/util/wallet-errors'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'
import { APP_DOMAIN, APP_URI, EXPIRES_AT_SECONDS } from '@/features/wallet/util/create-sign-in-payload'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'

/** Why we ask for a signature at all. Said in the wallet, before anything is signed. */
export const SIGN_IN_STATEMENT = 'Prove this wallet is yours so Barkley can guard it. This is free and moves nothing.'

/**
 * Sign in with Solana, without an `address`: the wallet picks the account itself, so authorizing
 * and signing happen in the one dialogue the user already opened. Costs nothing and moves nothing,
 * which is why it works with the Solana Mobile Fake Wallet and with an empty wallet.
 */
function createGuardSignInPayload(cluster: SolanaClusterId): SignInPayload {
  const session = createSignInSession()
  const issuedAt = session.issuedAt.toISOString()

  return {
    chainId: cluster,
    domain: APP_DOMAIN,
    expirationTime: new Date(session.issuedAt.getTime() + EXPIRES_AT_SECONDS * 1000).toISOString(),
    issuedAt,
    nonce: session.nonce,
    notBefore: issuedAt,
    requestId: session.requestId,
    resources: [`${APP_URI.replace(/\/$/, '')}/wallet`],
    statement: SIGN_IN_STATEMENT,
    uri: APP_URI,
    version: '1',
  }
}

export interface GuardSignIn {
  address: Address
  /** False when the wallet authorized us but does not speak Sign in with Solana. */
  proved: boolean
}

/**
 * One tap: connect and sign in. The kit's `signIn` sends the sign-in payload inside `authorize`,
 * so there is a single wallet round trip. A wallet that ignores the payload still gets connected.
 */
export function useGuardSignIn() {
  const { account, connect, signIn } = useMobileWallet()
  const { cluster } = useAppCluster()

  const mutation = useMutation({
    mutationFn: async (): Promise<GuardSignIn> => {
      try {
        const result = await signIn(createGuardSignInPayload(cluster.id))
        return { address: result.account.address, proved: true }
      } catch (error: unknown) {
        if (!isSignInUnsupported(error)) throw error
        const connected = await connect()
        return { address: connected.address, proved: false }
      }
    },
  })

  return { account, signIn: mutation }
}

/**
 * Resolves "alice.skr" to the wallet that owns it. `null` data means the name is not registered,
 * has expired, or is not a `.skr` name — not an error.
 */
export function useSkrLookup() {
  return useMutation({
    mutationFn: async (name: string) => await resolveSkrDomain(mainnetRpc, name),
  })
}
