// Token report: verdict stage, then the sheet with reasons and evidence, then one fixed action.
import { useRouter } from 'expo-router'
import { type ReactNode, useEffect, useRef } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { BarkleyApiError, type RiskReport } from '@/features/barkley/data-access/barkley-api'
import {
  addRecentCheck,
  addToWatchlist,
  clearWatchedChange,
  removeFromWatchlist,
  updateWatched,
  useWatchlist,
} from '@/features/barkley/data-access/local-store'
import { useTokenReport } from '@/features/barkley/data-access/use-barkley-queries'
import {
  LinksSection,
  MarketSection,
  OwnersSection,
  TradesSection,
  WhySection,
} from '@/features/barkley/screens/report-sections'
import { ReportStage } from '@/features/barkley/screens/report-stage'
import { clockTime } from '@/features/barkley/util/format'
import { isTokenAddress } from '@/features/barkley/util/parse-token-input'
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  GlassButton,
  Sheet,
  SkeletonSection,
  SpeechBubble,
  Stage,
} from '@/features/ui'
import { color, space, VERDICT } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

const ACTION_AREA = 56 + space.lg + space.group

function ReportLoading() {
  const router = useRouter()
  return (
    <ScrollView style={{ backgroundColor: color.paper }}>
      <Stage
        background={color.brand}
        bottomPad={space.section * 2}
        left={<GlassButton icon="back" label="Back" onPress={() => router.back()} />}
      >
        <View style={{ gap: space.xs, marginTop: space.lg }}>
          <AppText variant="title">Checking…</AppText>
          <AppText style={{ opacity: 0.75 }} variant="caption">
            Asking CoinGecko for the onchain data
          </AppText>
        </View>
        <View style={{ marginTop: space.group, maxWidth: 196 }}>
          <SpeechBubble text="Sniffing it out…" />
        </View>
      </Stage>
      <Sheet barkley={{ pose: 'ready', width: 112 }}>
        <View style={{ padding: space.page, paddingTop: space.section }}>
          <SkeletonSection rows={4} />
        </View>
      </Sheet>
    </ScrollView>
  )
}

/**
 * Writes the report into the recent list and the favorites. Keyed by address and generation time,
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
    // The verdict has been read by the time the screen closes, so the favorites list stops flagging it.
    return () => clearWatchedChange(mint)
  }, [mint, generatedAt])
}

function Footer({ report }: { report: RiskReport }) {
  return (
    <View style={{ alignItems: 'center', gap: space.xs }}>
      <AppText color={color.muted} variant="caption">{`Checked at ${clockTime(report.generatedAt)}`}</AppText>
      <AppText color={color.muted} style={{ textAlign: 'center' }} variant="caption">
        Not financial advice. Data by CoinGecko API
      </AppText>
    </View>
  )
}

/** The one fixed action under a report: keep this token in your favorites, or take it out again. */
function FavoriteAction({ report }: { report: RiskReport }) {
  const insets = useSafeAreaInsets()
  const watchlist = useWatchlist()
  const favorite = watchlist.some((item) => item.mint === report.address)
  const toggle = () =>
    favorite
      ? removeFromWatchlist(report.address)
      : addToWatchlist({
          addedAt: new Date().toISOString(),
          changed: false,
          imageUrl: report.imageUrl,
          lastRisk: report.risk,
          lastScore: report.score,
          mint: report.address,
          name: report.name,
          symbol: report.symbol,
        })
  return (
    <View
      style={{
        backgroundColor: color.paper,
        bottom: 0,
        left: 0,
        paddingBottom: space.group + insets.bottom,
        paddingHorizontal: space.page,
        paddingTop: space.lg,
        position: 'absolute',
        right: 0,
      }}
    >
      <Button
        icon={favorite ? 'starFill' : 'star'}
        label={favorite ? 'In favorites, tap to remove' : 'Add to favorites'}
        onPress={toggle}
        variant={favorite ? 'secondary' : 'primary'}
      />
    </View>
  )
}

/** One statement in the middle of the page: no data, an error, or an address that is none. */
function Middle({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: color.paper, flex: 1, justifyContent: 'center', padding: space.page }}>
      {children}
    </View>
  )
}

/** The mint comes out of the route, so it can be missing or junk. Nothing is fetched for it. */
export function ReportScreen({ mint }: { mint: string | undefined }) {
  const address = mint && isTokenAddress(mint) ? mint : null
  const query = useTokenReport(address)
  const router = useRouter()
  useReportSideEffects(query.data)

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
  if (query.isPending) return <ReportLoading />
  if (query.error instanceof BarkleyApiError && query.error.status === 404) {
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
    <View style={{ backgroundColor: color.paper, flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: ACTION_AREA + space.section }}>
        <ReportStage report={report} />
        <Sheet barkley={{ pose: VERDICT[report.risk].pose, width: 112 }}>
          <View style={{ gap: space.section, padding: space.page, paddingTop: space.section }}>
            <AppText variant="body">{report.headline || report.summary}</AppText>
            <WhySection report={report} />
            <OwnersSection report={report} />
            <MarketSection report={report} />
            <TradesSection report={report} />
            <LinksSection report={report} />
            <Footer report={report} />
          </View>
        </Sheet>
      </ScrollView>
      <FavoriteAction report={report} />
    </View>
  )
}
