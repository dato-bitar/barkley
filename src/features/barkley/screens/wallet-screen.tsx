// Wallet (the guard): one tap connects and signs in, then every token in the wallet gets a verdict.
// Stage on top in the colour of the worst verdict, paper leaf with rows below (FRONTEND-PLAN §4.6, §4.7, §10).
import type { Address } from '@solana/kit'
import { type Href, useRouter } from 'expo-router'
import { type ReactNode, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { WalletConnect, type WalletTargetView } from '@/features/barkley/screens/wallet-connect'
import { useGuardSignIn } from '@/features/barkley/screens/wallet-session'
import { WalletSheet } from '@/features/barkley/screens/wallet-sheet'
import { WalletStage } from '@/features/barkley/screens/wallet-stage'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'
import { SAMPLE_WALLET } from '@/features/barkley/util/wallet-sample'
import { worstVerdict } from '@/features/barkley/util/wallet-summary'
import { AppText, Button, EmptyState, ErrorState, Sheet, SkeletonRows, Stage } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** Room under the content for the floating dock. */
function useDockPad(): number {
  const insets = useSafeAreaInsets()
  return size.dock + space.page + insets.bottom + space.section
}

/** One statement in the middle of the page: nothing to sniff, or something went wrong. */
function Middle({ children, onStopViewing }: { children: ReactNode; onStopViewing?: () => void }) {
  const insets = useSafeAreaInsets()
  const dockPad = useDockPad()
  return (
    <View
      style={{
        backgroundColor: color.paper,
        flex: 1,
        justifyContent: 'center',
        paddingBottom: dockPad,
        paddingTop: insets.top,
      }}
    >
      {children}
      {/* A foreign wallet with nothing in it must not be a dead end. */}
      {onStopViewing ? <Button label="Stop viewing this wallet" onPress={onStopViewing} variant="text" /> : null}
    </View>
  )
}

/** Loading wears no verdict colour yet: the stage stays neutral until the verdicts are in. */
function WalletLoading({ count }: { count: number | null }) {
  const dockPad = useDockPad()
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: dockPad }} style={{ backgroundColor: color.paper }}>
      <Stage background={color.surface} bottomPad={space.section * 2}>
        <View style={{ gap: space.xs, marginTop: space.page }}>
          <AppText variant="title">
            {count === null ? 'Looking in the wallet…' : `Sniffing ${count} ${count === 1 ? 'token' : 'tokens'}…`}
          </AppText>
          <AppText color={color.muted} variant="caption">
            Asking CoinGecko about every token in it
          </AppText>
        </View>
      </Stage>
      <Sheet barkley={{ pose: 'ready', width: size.barkleyLean }}>
        <View style={{ padding: space.page, paddingTop: space.section }}>
          <SkeletonRows count={5} />
        </View>
      </Sheet>
    </ScrollView>
  )
}

function Guard({
  name,
  onStopViewing,
  onView,
  owner,
  signedInLabel,
}: {
  name?: string
  onStopViewing?: () => void
  onView: (target: WalletTargetView) => void
  owner: Address
  signedInLabel: string | null
}) {
  const router = useRouter()
  const dockPad = useDockPad()
  const holdings = useWalletHoldings(owner)
  const all = holdings.data ?? []
  const mints = all.slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
  const reports = useTokenReports(mints)

  const refresh = () => {
    void holdings.refetch()
    void reports.refetch()
  }
  const sample = () => onView({ address: SAMPLE_WALLET })

  if (holdings.isPending) return <WalletLoading count={null} />
  if (holdings.error)
    return (
      <Middle onStopViewing={onStopViewing}>
        <ErrorState onRetry={refresh} text={formatError(holdings.error)} title="Barkley lost the scent" />
      </Middle>
    )
  if (all.length === 0)
    return (
      <Middle onStopViewing={onStopViewing}>
        <EmptyState
          action={{ label: 'Try a sample wallet', onPress: sample }}
          pose="sleep"
          text="This wallet holds no tokens on Solana mainnet. Barkley checks balances on mainnet, whatever network the app is set to."
          title="Nothing to sniff here"
        />
      </Middle>
    )
  if (reports.isPending) return <WalletLoading count={mints.length} />
  if (reports.error || !reports.data)
    return (
      <Middle onStopViewing={onStopViewing}>
        <ErrorState onRetry={refresh} text={formatError(reports.error)} title="Barkley lost the scent" />
      </Middle>
    )

  const items = reports.data
  const worst = worstVerdict(items)
  const amounts = new Map(all.map((holding) => [holding.mint, holding.amount]))

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: dockPad }} style={{ backgroundColor: color.paper }}>
      <WalletStage
        holdings={all}
        items={items}
        name={name}
        onRefresh={refresh}
        onStopViewing={onStopViewing}
        owner={owner}
        worst={worst}
      />
      <WalletSheet
        amounts={amounts}
        holdingsTotal={all.length}
        items={items}
        onOpen={(mint) => router.push(`/wallet/token/${mint}` as Href)}
        signedInLabel={signedInLabel}
        worst={worst}
      />
    </ScrollView>
  )
}

export function WalletScreen() {
  const { account, signIn } = useGuardSignIn()
  const [viewed, setViewed] = useState<WalletTargetView | null>(null)
  const owner = viewed?.address ?? account?.address ?? null

  if (!owner) {
    return (
      <WalletConnect
        connecting={signIn.isPending}
        error={signIn.error ? walletConnectErrorText(signIn.error) : null}
        onConnect={() => signIn.mutate()}
        onView={setViewed}
      />
    )
  }

  const foreign = !!viewed && viewed.address !== account?.address
  const proof = signIn.data && signIn.data.address === owner ? signIn.data : null
  const signedInLabel = proof ? `${proof.proved ? 'Signed in' : 'Connected'} as ${shortAddress(owner)}` : null

  return (
    <Guard
      key={owner}
      name={foreign ? viewed.name : undefined}
      onStopViewing={foreign ? () => setViewed(null) : undefined}
      onView={setViewed}
      owner={owner}
      signedInLabel={signedInLabel}
    />
  )
}
