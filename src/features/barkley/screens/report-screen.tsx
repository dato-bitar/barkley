// A token's own page, all on the off-white paper: who it is, the verdict, why, the market, the links.
// One rule for every gap: 32 between two blocks, 12 inside one, measured by what you see.
import { type Query, useIsFetching, useQueryClient } from '@tanstack/react-query'
import { type Href, Redirect, useRouter } from 'expo-router'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { BarkleyApiError, type RiskReport } from '@/features/barkley/data-access/barkley-api'
import { addRecentCheck, clearWatchedChange, updateWatched } from '@/features/barkley/data-access/local-store'
import { useAddressKind } from '@/features/barkley/data-access/use-address-kind'
import { useTokenReport } from '@/features/barkley/data-access/use-barkley-queries'
import { LINKS_HEAD_SLACK, LinksBlock } from '@/features/barkley/screens/report-links'
import { MARKET_HEAD_SLACK, MarketBlock, useMarketLoading } from '@/features/barkley/screens/report-market'
import {
  IDENTITY_LOGO,
  IDENTITY_TOP_SLACK,
  ReportTopBar,
  TokenIdentity,
  topBarHeight,
} from '@/features/barkley/screens/report-top'
import { VERDICT_CARD_HEIGHT, VerdictCard } from '@/features/barkley/screens/report-verdict'
import { CopycatRow, WHY_HEAD_SLACK, WhyBlock } from '@/features/barkley/screens/report-why'
import { BarkleyCard } from '@/features/barkley/ui/barkley-card'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { timeAgo } from '@/features/barkley/util/format'
import { isTokenAddress } from '@/features/barkley/util/parse-token-input'
import { AppText, Button, EmptyState, ErrorState, PullPart, PullScroll, SkeletonSection, Skeleton } from '@/features/ui'
import { haptic } from '@/features/ui/haptics'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, radius, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

const FOOT = inkInset('fine')
/** The grey name and address while the token is still being read, in the shape of the real ones. */
const SKELETON = { address: 116, name: '58%', pill: 26 }

/**
 * Writes the report into the recent list and the favorites, and lets you feel the verdict. Keyed by address and generation time,
 * so one report is written once however often React re-renders with the same object.
 */
function useReportSideEffects(report: RiskReport | undefined) {
  const latest = useRef(report)
  const mint = report?.address
  const generatedAt = report?.generatedAt

  // Kept outside the write below so a new object with the same verdict does not write it again.
  useEffect(() => {
    latest.current = report
  }, [report])

  useEffect(() => {
    const current = latest.current
    if (!current || !mint || !generatedAt) return
    addRecentCheck({
      checkedAt: new Date().toISOString(),
      imageUrl: current.imageUrl,
      mint: current.address,
      name: current.name,
      risk: current.risk,
      score: current.score,
      symbol: current.symbol,
    })
    updateWatched(current.address, current.risk, current.score)
    haptic.verdict(current.risk)
    // The verdict has been read by the time the screen closes, so the favorites list stops flagging it.
    return () => clearWatchedChange(mint)
  }, [mint, generatedAt])
}

function Footer({ report }: { report: RiskReport }) {
  return (
    <View style={styles.foot}>
      <AppText color={color.muted} variant="fine">
        {`Checked ${timeAgo(report.generatedAt)}. Pull down to refresh.`}
      </AppText>
      <CoinGeckoCredit />
    </View>
  )
}

/** One statement in the middle of the page: no data, an error, or an address that is none. */
function Middle({ children }: { children: ReactNode }) {
  return <View style={styles.middle}>{children}</View>
}

/** The page's own shape in grey while it loads: the token, the card, the first reasons. */
function ReportLoading({ top }: { top: number }) {
  return (
    <View style={[styles.body, { paddingTop: top }]}>
      <View style={styles.loadingId}>
        <Skeleton height={IDENTITY_LOGO} radius={radius.full} width={IDENTITY_LOGO} />
        <View style={styles.loadingWords}>
          <Skeleton height={SKELETON.pill} width={SKELETON.name} />
          <Skeleton height={SKELETON.pill} radius={radius.full} width={SKELETON.address} />
        </View>
      </View>
      <View style={styles.card}>
        <BarkleyCard background={color.surface} height={VERDICT_CARD_HEIGHT} />
      </View>
      <View style={styles.why}>
        <SkeletonSection rows={3} />
      </View>
    </View>
  )
}

/** The mint comes out of the route, so it can be missing or junk. Nothing is fetched for it. */
export function ReportScreen({ mint }: { mint: string | undefined }) {
  const address = mint && isTokenAddress(mint) ? mint : null
  const query = useTokenReport(address)
  // CoinGecko knows no token here: a pasted wallet looks exactly like this, so ask the chain before saying so.
  const unknown = query.error instanceof BarkleyApiError && query.error.status === 404
  const kind = useAddressKind(address, unknown)
  const marketLoading = useMarketLoading(query.data)
  // Pulling down refreshes what this page shows (report, holders, the chart on screen) and waits for all of it.
  const ofThisToken = (item: Query) => item.queryKey[0] === 'barkley' && item.queryKey.includes(address)
  const fetching = useIsFetching({ predicate: ofThisToken })
  // Only the first load waits for the chart: a refresh that moves the pool must not blank the page again.
  const [settled, setSettled] = useState(false)
  if (!settled && query.data && !marketLoading) setSettled(true)
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const client = useQueryClient()
  useReportSideEffects(query.data)

  const barHeight = topBarHeight(insets.top)
  const contentTop = barHeight + visibleGap(space.section, 0, IDENTITY_TOP_SLACK)
  const refresh = () => void client.refetchQueries({ predicate: ofThisToken, type: 'active' })

  if (!address) {
    return (
      <Middle>
        <EmptyState
          pose="confused"
          text="A Solana token address is 32 to 44 letters and numbers. Paste the address or scan the code again."
          title="That is not a token address"
        />
        <Button label="Back" onPress={() => router.back()} variant="text" />
      </Middle>
    )
  }
  if (unknown && kind.data === 'wallet') return <Redirect href={`/wallet/tokens?owner=${address}` as Href} />
  if (query.isPending || (!settled && marketLoading) || (unknown && kind.isPending)) {
    return (
      <View style={styles.page}>
        <ReportLoading top={contentTop} />
        <View style={styles.bar}>
          <ReportTopBar report={null} />
        </View>
      </View>
    )
  }
  if (unknown) {
    return (
      <Middle>
        <EmptyState
          pose="confused"
          text="CoinGecko has no trading data for this token yet. Brand-new or never traded: be extra careful."
          title="Huh? I can’t pick up a scent."
        />
        <Button label="Back" onPress={() => router.back()} variant="text" />
      </Middle>
    )
  }
  if (query.error || !query.data) {
    return (
      <Middle>
        <ErrorState
          onRetry={() => void query.refetch()}
          text={formatError(query.error)}
          title="Barkley lost the scent"
        />
        <Button label="Back" onPress={() => router.back()} variant="text" />
      </Middle>
    )
  }

  const report = query.data
  return (
    <View style={styles.page}>
      <PullScroll
        contentContainerStyle={{ paddingBottom: insets.bottom + space.section, paddingTop: contentTop }}
        onRefresh={refresh}
        refreshing={fetching > 0}
        style={styles.page}
      >
        <View style={styles.body}>
          <TokenIdentity report={report} />
          <PullPart order={1} style={styles.card}>
            <VerdictCard level={report.risk} />
          </PullPart>
          {report.impersonates ? (
            <PullPart order={2} style={styles.copycat}>
              <CopycatRow real={report.impersonates} />
            </PullPart>
          ) : null}
          <PullPart order={2} style={styles.why}>
            <WhyBlock report={report} />
          </PullPart>
          <PullPart order={3} style={styles.market}>
            <MarketBlock report={report} />
          </PullPart>
          <PullPart order={4} style={styles.links}>
            <LinksBlock report={report} />
          </PullPart>
          <PullPart order={5}>
            <Footer report={report} />
          </PullPart>
        </View>
      </PullScroll>
      <View style={styles.bar}>
        <ReportTopBar report={report} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { left: 0, position: 'absolute', right: 0, top: 0 },
  body: { paddingHorizontal: space.page },
  card: { marginTop: space.section },
  copycat: { marginTop: space.md },
  foot: { alignItems: 'center', gap: space.xs, marginTop: visibleGap(space.section, 0, FOOT.above) },
  loadingId: { alignItems: 'flex-end', flexDirection: 'row', gap: space.md },
  links: { marginTop: visibleGap(space.section, 0, LINKS_HEAD_SLACK) },
  loadingWords: { flex: 1, gap: space.sm },
  market: { marginTop: visibleGap(space.section, 0, MARKET_HEAD_SLACK) },
  middle: { backgroundColor: color.paper, flex: 1, justifyContent: 'center', padding: space.page },
  page: { backgroundColor: color.paper, flex: 1 },
  why: { marginTop: visibleGap(space.section, 0, WHY_HEAD_SLACK) },
})
