// Radar: what launched on Solana in the last hours, or what is trending. One list at a time on the paper,
// one title that names it, and under every ticker the finding that decided its verdict. No distribution and
// no counts: that is detail for the token page (DESIGN-PRINCIPLES 2, 4).
import { type Href, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { RadarItem, RadarList } from '@/features/barkley/data-access/barkley-api'
import { useWatchlist } from '@/features/barkley/data-access/local-store'
import { useRadar } from '@/features/barkley/data-access/use-barkley-queries'
import { topBarHeight } from '@/features/barkley/screens/report-top'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { MiniPill } from '@/features/barkley/ui/mini-pill'
import { BackBar } from '@/features/barkley/ui/page-bar'
import {
  RADAR_EMPTY,
  RADAR_PRELIMINARY,
  RADAR_TITLE,
  radarFootText,
  radarOrder,
  radarRowText,
} from '@/features/barkley/util/radar-text'
import { AppText, EmptyState, ErrorState, Row, Rows, Segmented, SkeletonSection, TokenAvatar } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, space } from '@/features/ui/theme'
import { verdictLook } from '@/features/ui/verdict-pill'
import { formatError } from '@/features/wallet/util/format-error'

/** New first: the radar is there for what has just appeared. Check's "See all" asks for one of the two. */
const LISTS: readonly RadarList[] = ['new', 'trending']
/** The switch carries no counts here, so it sits in the shorter 40 track, like the chart's ranges. */
const SWITCH_HEIGHT = 40
const TITLE = inkInset('title')
const FOOT = inkInset('fine')

/** One token: the ticker, the finding under it, and the verdict as a small mark at the end. */
function RadarRow({
  favorite,
  item,
  list,
  onOpen,
}: {
  favorite: boolean
  item: RadarItem
  list: RadarList
  onOpen: (mint: string) => void
}) {
  const text = radarRowText(item, list)

  return (
    <Row
      accessibilityHint="Opens the full check"
      favorite={favorite}
      leading={<TokenAvatar size={40} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />}
      onPress={() => onOpen(item.address)}
      subtitle={text.subtitle}
      title={text.title}
      trailing={<MiniPill level={item.risk} />}
      trailingLabel={verdictLook(item.risk).label}
    />
  )
}

export function RadarScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  // Check's columns open the radar on the list they show ("See all").
  const { list: asked } = useLocalSearchParams<{ list?: string }>()
  const [at, setAt] = useState(asked === 'trending' ? 1 : 0)
  const list = LISTS[at] ?? 'new'
  const radar = useRadar(list)
  const starred = new Set(useWatchlist().map((entry) => entry.mint))

  const barHeight = topBarHeight(insets.top)
  const data = radar.data
  const items = data ? radarOrder(data.items, list) : []
  // A cold trending radar fans out into 15 reports and takes up to 8 s: that is a wait, not an error.
  const loading = radar.isPending
  // 503 means CoinGecko is overloaded (backend note 4): an error with a way to try again, never "nothing found".
  const failed = !loading && (!!radar.error || !data)
  const preliminary = items.some((item) => !item.impersonationChecked)

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + space.section,
          paddingTop: barHeight + visibleGap(space.section, 0, TITLE.above),
        }}
        refreshControl={
          <RefreshControl
            onRefresh={() => void radar.refetch()}
            progressViewOffset={barHeight}
            refreshing={!loading && radar.isFetching}
            tintColor={color.ink}
          />
        }
        style={styles.page}
      >
        <View style={styles.body}>
          <AppText variant="title">{RADAR_TITLE[list]}</AppText>
          <View style={styles.switch}>
            <Segmented
              height={SWITCH_HEIGHT}
              index={at}
              items={[{ label: 'New' }, { label: 'Trending' }]}
              label="Radar list"
              onChange={setAt}
            />
          </View>

          <View style={styles.content}>
            {loading ? (
              <SkeletonSection rows={5} />
            ) : failed ? (
              <ErrorState
                onRetry={() => void radar.refetch()}
                text={formatError(radar.error)}
                title="Barkley lost the scent"
              />
            ) : items.length === 0 ? (
              <EmptyState pose="sleep" title={RADAR_EMPTY[list]} />
            ) : (
              <Rows>
                {items.map((item) => (
                  <RadarRow
                    favorite={starred.has(item.address)}
                    item={item}
                    key={item.address}
                    list={list}
                    onOpen={(mint) => router.push(`/token/${mint}` as Href)}
                  />
                ))}
              </Rows>
            )}
          </View>

          <View style={styles.foot}>
            {preliminary ? (
              <AppText color={color.muted} style={styles.centred} variant="fine">
                {RADAR_PRELIMINARY}
              </AppText>
            ) : null}
            {data && items.length > 0 ? (
              <AppText color={color.muted} style={styles.centred} variant="fine">
                {radarFootText({ count: items.length, updatedAt: data.updatedAt })}
              </AppText>
            ) : null}
            <CoinGeckoCredit />
          </View>
        </View>
      </ScrollView>
      <BackBar />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.page },
  centred: { textAlign: 'center' },
  /** 32 under the switch, measured to the first row's text, not to its padding. */
  content: { marginTop: visibleGap(space.section, 0, space.sm) },
  foot: { alignItems: 'center', gap: space.xs, marginTop: visibleGap(space.section, 0, FOOT.above) },
  page: { backgroundColor: color.paper, flex: 1 },
  switch: { marginTop: visibleGap(space.section, TITLE.below) },
})
