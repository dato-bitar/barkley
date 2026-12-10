// Wallet (the guard): what the wallet is worth, one verdict about the tokens that hold money, which ones
// those are, and the two chores. Everything on the off-white paper: a wallet has many verdicts at once,
// so no single colour may speak for it (DESIGN-PRINCIPLES 1 and 2).
import type { Address } from '@solana/kit'
import { type Href, useRouter } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import type { CleanupResult } from '@/features/barkley/data-access/use-wallet-actions'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { SideDrawer } from '@/features/barkley/screens/side-drawer'
import { WalletCleanupDone } from '@/features/barkley/screens/wallet-cleanup-done'
import { WalletCleanupSheet } from '@/features/barkley/screens/wallet-cleanup-sheet'
import { WalletConnect } from '@/features/barkley/screens/wallet-connect'
import { WalletHead } from '@/features/barkley/screens/wallet-head'
import { WalletRevokeSheet } from '@/features/barkley/screens/wallet-revoke-sheet'
import { useGuardSignIn } from '@/features/barkley/screens/wallet-session'
import { WalletSwitchSheet } from '@/features/barkley/screens/wallet-switch-sheet'
import { CleanupChore, RevokeChore } from '@/features/barkley/screens/wallet-chores'
import { WalletEmptyCard, WalletTokenRows, WalletVerdictCard } from '@/features/barkley/screens/wallet-verdict'
import { BarkleyCard } from '@/features/barkley/ui/barkley-card'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { timeAgo } from '@/features/barkley/util/format'
import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'
import {
  cardLevel,
  splitWallet,
  tokensAtLevel,
  uncheckedText,
  walletTokens,
  walletTotalUsd,
} from '@/features/barkley/util/wallet-view'
import { AppText, Button, ErrorState, SkeletonSection } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

type OpenSheet = 'none' | 'switch' | 'revoke' | 'cleanup'

/** Room under the content for the floating dock. */
function useDockPad(): number {
  const insets = useSafeAreaInsets()
  return size.dock + space.page + insets.bottom + space.section
}

/** The card's place while the verdicts are still coming in: the same shape, without a colour. */
const CARD_HEIGHT = 150

function Guard({
  onStopViewing,
  owner,
  own,
}: {
  /** Set while someone else's wallet is on screen: the way back to your own. */
  onStopViewing?: () => void
  owner: Address
  /** False for a wallet you only look at: then nothing may be signed for it. */
  own: boolean
}) {
  const router = useRouter()
  const dockPad = useDockPad()
  const [drawer, setDrawer] = useState(false)
  const [sheet, setSheet] = useState<OpenSheet>('none')
  const [cleaned, setCleaned] = useState<CleanupResult | null>(null)

  const holdings = useWalletHoldings(owner)
  const held = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS)
  const reports = useTokenReports(held.map((holding) => holding.mint))

  const refresh = () => {
    void holdings.refetch()
    void reports.refetch()
  }

  const tokens = walletTokens(held, reports.data ?? [])
  const { junk, real, unchecked } = splitWallet(tokens)
  const level = cardLevel(real)
  const listed = tokensAtLevel(real, level)
  const delegations = own ? (holdings.data?.delegations ?? []) : []
  const symbolOf = (mint: string) => tokens.find((token) => token.mint === mint)?.item.report?.symbol ?? null

  const loading = holdings.isPending || (held.length > 0 && reports.isPending)
  const error = holdings.error ?? reports.error
  const checkedAt = Math.max(holdings.dataUpdatedAt, reports.dataUpdatedAt)

  if (cleaned) return <WalletCleanupDone onClose={() => setCleaned(null)} owner={owner} result={cleaned} />

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: dockPad }}
        refreshControl={
          <RefreshControl
            onRefresh={refresh}
            refreshing={holdings.isFetching || reports.isFetching}
            tintColor={color.ink}
          />
        }
        style={styles.page}
      >
        <WalletHead
          action={
            own
              ? { icon: 'switch', label: 'Switch wallet', onPress: () => setSheet('switch') }
              : onStopViewing
                ? { icon: 'close', label: 'Stop viewing this wallet', onPress: onStopViewing }
                : null
          }
          count={loading ? null : held.length}
          onOpenDrawer={() => setDrawer(true)}
          showMoney={!error}
          total={loading ? null : walletTotalUsd(tokens, holdings.data?.sol ?? null)}
        />

        <View style={styles.body}>
          {loading ? (
            <>
              <BarkleyCard background={color.surface} height={CARD_HEIGHT} />
              <View style={styles.list}>
                <SkeletonSection rows={2} />
              </View>
            </>
          ) : error ? (
            <ErrorState onRetry={refresh} text={formatError(error)} title="Barkley lost the scent" />
          ) : real.length === 0 && junk.length === 0 && unchecked.length > 0 ? (
            <ErrorState onRetry={refresh} text={uncheckedText(unchecked.length)} title="Barkley lost the scent" />
          ) : real.length === 0 ? (
            <>
              <WalletEmptyCard junkOnly={junk.length > 0} />
              {own && junk.length > 0 ? (
                <View style={styles.chore}>
                  <CleanupChore count={junk.length} onPress={() => setSheet('cleanup')} />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <WalletVerdictCard
                count={level === 'low' ? real.length : listed.length}
                level={level}
                total={real.length}
              />
              <View style={styles.list}>
                {listed.length > 0 ? (
                  <WalletTokenRows onOpen={(mint) => router.push(`/wallet/token/${mint}` as Href)} tokens={listed} />
                ) : null}
                <Button
                  label={`See all ${real.length} ${real.length === 1 ? 'token' : 'tokens'}`}
                  onPress={() => router.push(`/wallet/tokens?owner=${owner}` as Href)}
                  variant="text"
                />
              </View>
              {delegations.length > 0 ? (
                <View style={styles.chore}>
                  <RevokeChore count={delegations.length} onPress={() => setSheet('revoke')} />
                </View>
              ) : null}
              {own && junk.length > 0 ? (
                <View style={styles.junk}>
                  <CleanupChore count={junk.length} onPress={() => setSheet('cleanup')} />
                </View>
              ) : null}
            </>
          )}

          <View style={styles.foot}>
            {checkedAt > 0 && !error ? (
              <AppText color={color.muted} style={styles.centred} variant="caption">
                {`Checked ${timeAgo(new Date(checkedAt).toISOString())}. Pull down to refresh.`}
              </AppText>
            ) : null}
            {!loading && !error && unchecked.length > 0 ? (
              <AppText color={color.muted} style={styles.centred} variant="caption">
                {uncheckedText(unchecked.length)}
              </AppText>
            ) : null}
            {holdings.data?.truncated ? (
              <AppText color={color.muted} style={styles.centred} variant="caption">
                {`This wallet holds more than Barkley checks. The first ${MAX_HOLDINGS} are above.`}
              </AppText>
            ) : null}
            <CoinGeckoCredit />
          </View>
        </View>
      </ScrollView>

      <SideDrawer onClose={() => setDrawer(false)} open={drawer} />
      <WalletSwitchSheet onClose={() => setSheet('none')} open={sheet === 'switch'} />
      <WalletRevokeSheet
        delegations={delegations}
        onClose={() => setSheet('none')}
        onDone={refresh}
        open={sheet === 'revoke'}
        owner={owner}
        symbolOf={symbolOf}
      />
      <WalletCleanupSheet
        junk={junk}
        onClose={() => setSheet('none')}
        onDone={(result) => {
          setSheet('none')
          setCleaned(result)
          refresh()
        }}
        open={sheet === 'cleanup'}
        owner={owner}
        serverEmptyCount={holdings.data?.emptyAccounts.length ?? 0}
      />
    </View>
  )
}

export function WalletScreen() {
  const { account, signIn } = useGuardSignIn()
  const [viewed, setViewed] = useState<Address | null>(null)
  const [drawer, setDrawer] = useState(false)
  const owner = viewed ?? account?.address ?? null

  if (!owner) {
    return (
      <View style={styles.page}>
        <WalletConnect
          connecting={signIn.isPending}
          error={signIn.error ? walletConnectErrorText(signIn.error) : null}
          onConnect={() => signIn.mutate()}
          onOpenDrawer={() => setDrawer(true)}
          onView={setViewed}
        />
        <SideDrawer onClose={() => setDrawer(false)} open={drawer} />
      </View>
    )
  }

  const foreign = !!viewed && viewed !== account?.address
  return <Guard key={owner} onStopViewing={foreign ? () => setViewed(null) : undefined} own={!foreign} owner={owner} />
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.page, paddingTop: space.section },
  centred: { textAlign: 'center' },
  chore: { marginTop: space.section },
  foot: { gap: space.xs, marginTop: space.section },
  junk: { marginTop: space.md },
  list: { marginTop: space.md },
  page: { backgroundColor: color.paper, flex: 1 },
})
