// See all: every token you really hold, grouped by verdict, most money first inside each group.
// Levels without tokens are left out, and no row wears a pill: the group above it says the level.
import type { Address } from '@solana/kit'
import { StatusBar } from 'expo-status-bar'
import { type Href, useRouter } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { GroupHead } from '@/features/barkley/ui/group-head'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { WalletTokenRows } from '@/features/barkley/screens/wallet-verdict'
import { splitWallet, tokenCountText, usdExact, walletTokens } from '@/features/barkley/util/wallet-view'
import { AppText, EmptyState, ErrorState, GlassButton, SkeletonSection } from '@/features/ui'
import { color, size, space, VERDICT } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

const LEVELS: readonly RiskLevel[] = ['high', 'medium', 'low']
/** The dot colours: the same three the radar's bars use, so a level looks the same everywhere. */
const DOT: Record<RiskLevel, string> = { high: color.dataHigh, low: color.dataLow, medium: color.dataMid }

/** `own` is false for a wallet you are only looking at (the sample, a scanned or pasted address). */
export function WalletTokensScreen({ own, owner }: { own: boolean; owner: Address | null }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const holdings = useWalletHoldings(owner)
  const held = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS)
  const reports = useTokenReports(held.map((holding) => holding.mint))
  const { real } = splitWallet(walletTokens(held, reports.data ?? []))
  const worth = real.reduce((sum, token) => sum + (token.valueUsd ?? 0), 0)
  const loading = holdings.isPending || (held.length > 0 && reports.isPending)
  const error = holdings.error ?? reports.error

  const refresh = () => {
    void holdings.refetch()
    void reports.refetch()
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.section }} style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.body, { paddingTop: insets.top }]}>
        <View style={styles.top}>
          <GlassButton icon="back" label="Back" onPress={() => router.back()} surface />
        </View>
        <View style={styles.title}>
          <AppText variant="title">{own ? 'Your tokens' : 'This wallet'}</AppText>
          {/* The count only once it is true: a "0 tokens" while loading would be a wrong answer. */}
          {loading || error || !owner ? null : (
            <AppText color={color.muted} variant="caption">
              {own
                ? `${tokenCountText(real.length)} worth ${usdExact(worth)}`
                : `${shortAddress(owner)} holds ${tokenCountText(real.length)} worth ${usdExact(worth)}`}
            </AppText>
          )}
        </View>

        {!owner ? (
          <EmptyState
            action={{ label: 'Back', onPress: () => router.back() }}
            pose="confused"
            text="Connect a wallet on the Wallet tab, then Barkley can list what is in it."
            title="No wallet open"
          />
        ) : loading ? (
          <SkeletonSection rows={4} />
        ) : error ? (
          <ErrorState onRetry={refresh} text={formatError(error)} title="Barkley lost the scent" />
        ) : (
          <View style={styles.groups}>
            {LEVELS.map((level) => {
              const tokens = real.filter((token) => token.verdict === level)
              if (tokens.length === 0) return null
              return (
                <View key={level} style={styles.group}>
                  <GroupHead count={tokens.length} dot={DOT[level]} label={VERDICT[level].label} />
                  <WalletTokenRows onOpen={(mint) => router.push(`/wallet/token/${mint}` as Href)} tokens={tokens} />
                </View>
              )
            })}
            <AppText color={color.muted} style={styles.footnote} variant="caption">
              Junk tokens are not counted here.
            </AppText>
          </View>
        )}
        <View style={styles.credit}>
          <CoinGeckoCredit />
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.page },
  credit: { marginTop: space.section },
  footnote: { marginTop: space.md, textAlign: 'center' },
  group: { gap: space.sm },
  groups: { gap: space.section },
  page: { backgroundColor: color.paper, flex: 1 },
  title: { gap: 2, marginBottom: space.section, marginTop: space.lg },
  top: { height: size.buttonSmall, justifyContent: 'center', marginTop: space.xs },
})
