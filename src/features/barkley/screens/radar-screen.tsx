// Radar: what is launching on Solana right now, and how much of it smells bad.
// One neutral stage, then the paper with the distribution and one row per token (FRONTEND-PLAN §4.3, §10).
import { type Href, useRouter, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Radar, RadarItem, RadarList } from '@/features/barkley/data-access/barkley-api'
import { useWatchlist } from '@/features/barkley/data-access/local-store'
import { useRadar } from '@/features/barkley/data-access/use-barkley-queries'
import { radarCountText, radarSubtitle, radarUpdatedText, skippedText } from '@/features/barkley/util/radar-text'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import {
  AppText,
  DataBar,
  ErrorState,
  GlassButton,
  Legend,
  Row,
  Rows,
  Segmented,
  Sheet,
  SkeletonRows,
  SpeechBubble,
  Stage,
  TokenAvatar,
  VerdictPill,
} from '@/features/ui'
import { color, space, VERDICT } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** Trending first in the switch, but "New" is what the radar is for, so it opens there. */
const LISTS: readonly RadarList[] = ['trending', 'new']
const DEFAULT_LIST = 1

export function RadarScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  // Check's sections open the radar on the list they show ("See all").
  const { list: asked } = useLocalSearchParams<{ list?: string }>()
  const [at, setAt] = useState(asked === 'trending' ? 0 : asked === 'new' ? 1 : DEFAULT_LIST)
  const list = LISTS[at] ?? 'new'
  const radar = useRadar(list)

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.section }} style={styles.page}>
      <Stage
        background={color.surface}
        bottomPad={space.section + space.lg}
        left={<GlassButton icon="back" label="Back" onPress={() => router.back()} />}
      >
        <View style={styles.head}>
          <AppText variant="title">Radar</AppText>
        </View>
      </Stage>
      <Sheet barkley={radar.isPending ? { pose: 'ready' } : undefined}>
        <View style={styles.body}>
          <Segmented index={at} items={[{ label: 'Trending' }, { label: 'New' }]} label="Radar list" onChange={setAt} />
          {radar.isPending ? (
            <RadarLoading />
          ) : radar.error || !radar.data ? (
            <ErrorState
              onRetry={() => void radar.refetch()}
              text={formatError(radar.error)}
              title="Radar could not load"
            />
          ) : (
            <RadarContent data={radar.data} open={(mint) => router.push(`/token/${mint}` as Href)} />
          )}
          <AppText color={color.muted} style={styles.footer} variant="caption">
            Quick checks. Open a token for the full check.
          </AppText>
          <CoinGeckoCredit />
        </View>
      </Sheet>
    </ScrollView>
  )
}

/** A cold radar fans out into 15 reports and can take ~8 s, so the wait says what it is doing. */
function RadarLoading() {
  return (
    <View style={styles.loading}>
      <SpeechBubble text="Sniffing the newest tokens…" />
      <AppText color={color.muted} variant="caption">
        A cold radar takes up to 8 seconds.
      </AppText>
      <SkeletonRows count={5} />
    </View>
  )
}

function RadarContent({ data, open }: { data: Radar; open: (mint: string) => void }) {
  const { counts, items, skipped, updatedAt } = data
  const skippedLine = skippedText(skipped)

  if (items.length === 0) {
    return (
      <View style={styles.group}>
        <AppText variant="body">No token on this list had enough data to judge right now.</AppText>
        {skippedLine ? (
          <AppText color={color.muted} variant="caption">
            {skippedLine}
          </AppText>
        ) : null}
      </View>
    )
  }

  return (
    <>
      <View style={styles.group}>
        <View style={styles.countLine}>
          <AppText variant="big">{radarCountText(counts.high, items.length)}</AppText>
          <AppText style={styles.countWords} variant="body">
            are High risk
          </AppText>
        </View>
        <DataBar
          segments={[
            { color: color.dataHigh, key: 'high', value: counts.high },
            { color: color.dataMid, key: 'medium', value: counts.medium },
            { color: color.dataLow, key: 'low', value: counts.low },
          ]}
        />
        {/* The legend only earns its place when the tokens split across levels. */}
        {[counts.high, counts.medium, counts.low].filter((n) => n > 0).length > 1 ? (
          <Legend
            items={[
              { icon: 'high', iconColor: color.dataHigh, label: 'High', value: String(counts.high) },
              { icon: 'mid', iconColor: color.dataMid, label: 'Medium', value: String(counts.medium) },
              { icon: 'low', iconColor: color.dataLow, label: 'Low', value: String(counts.low) },
            ]}
          />
        ) : null}
        <AppText color={color.muted} variant="caption">
          {radarUpdatedText(updatedAt)}
        </AppText>
      </View>
      <Rows>
        {items.map((item) => (
          <RadarRow item={item} key={item.address} open={open} />
        ))}
      </Rows>
      {skippedLine ? (
        <AppText color={color.muted} variant="caption">
          {skippedLine}
        </AppText>
      ) : null}
    </>
  )
}

export function RadarRow({ item, open }: { item: RadarItem; open: (mint: string) => void }) {
  const favorites = useWatchlist()

  return (
    <Row
      favorite={favorites.some((entry) => entry.mint === item.address)}
      leading={<TokenAvatar size={40} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />}
      onPress={() => open(item.address)}
      subtitle={radarSubtitle(item)}
      title={item.symbol ?? item.name ?? 'Unknown token'}
      trailing={<VerdictPill level={item.risk} />}
      trailingLabel={VERDICT[item.risk].label}
    />
  )
}

const styles = StyleSheet.create({
  body: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  countLine: { alignItems: 'baseline', flexDirection: 'row', gap: space.md },
  countWords: { flex: 1 },
  footer: { textAlign: 'center' },
  group: { gap: space.md },
  head: { gap: space.sm, marginTop: space.md, maxWidth: 290 },
  loading: { gap: space.lg },
  page: { backgroundColor: color.paper },
})
