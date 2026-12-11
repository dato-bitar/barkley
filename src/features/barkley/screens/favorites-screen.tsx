// Favorites: every token you starred, grouped by the verdict of your last check, like "Your tokens".
// Nothing is fetched here: these are the stored verdicts, so no row promises to be fresh. A verdict that
// moved since you last looked says so in ink. Taking the star off happens on the token's own page.
import { type Href, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { type WatchedToken, useWatchlist } from '@/features/barkley/data-access/local-store'
import { topBarHeight } from '@/features/barkley/screens/report-top'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { GroupHead } from '@/features/barkley/ui/group-head'
import { BackBar } from '@/features/barkley/ui/page-bar'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { favoriteLine, groupFavorites } from '@/features/barkley/util/favorites-view'
import { AppText, Button, EmptyState, Rows, Tap, TokenAvatar } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space, VERDICT } from '@/features/ui/theme'

/** The dot colours: the same three the other grouped lists use, so a level looks the same everywhere. */
const DOT: Record<RiskLevel, string> = { high: color.dataHigh, low: color.dataLow, medium: color.dataMid }
const TITLE = inkInset('title')
const AVATAR = 40

/**
 * A starred token. Its own row and not the house `Row`, because the changed verdict is news and has to
 * read in ink; the house row writes its second line in grey. Nothing at the end: the group says the verdict.
 */
function FavoriteRow({ item, onOpen }: { item: WatchedToken; onOpen: (mint: string) => void }) {
  const title = item.symbol ?? item.name ?? shortAddress(item.mint)
  const line = favoriteLine(item, title)

  return (
    <Tap
      accessibilityHint="Opens the full check"
      accessibilityLabel={[title, line?.text].filter((part) => !!part).join(', ')}
      onPress={() => onOpen(item.mint)}
      style={styles.row}
    >
      <TokenAvatar size={AVATAR} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />
      <View style={styles.rowText}>
        <AppText numberOfLines={1} variant="rowTitle">
          {title}
        </AppText>
        {line ? (
          <AppText color={line.changed ? color.ink : color.muted} numberOfLines={1} variant="caption">
            {line.text}
          </AppText>
        ) : null}
      </View>
    </Tap>
  )
}

export function FavoritesScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const favorites = useWatchlist()
  const groups = groupFavorites(favorites)
  const barHeight = topBarHeight(insets.top)
  const open = (mint: string) => router.push(`/token/${mint}` as Href)

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + space.section,
          paddingTop: barHeight + visibleGap(space.section, 0, TITLE.above),
        }}
        style={styles.page}
      >
        <View style={styles.body}>
          <AppText variant="title">Favorites</AppText>

          <View style={styles.content}>
            {groups.length === 0 ? (
              <View style={styles.empty}>
                <EmptyState pose="ready" text="Tap the star on a token to keep it here." title="No favorites yet." />
                <Button label="Check a token" onPress={() => router.navigate('/' as Href)} variant="text" />
              </View>
            ) : (
              <View style={styles.groups}>
                {groups.map((group) => (
                  <View key={group.level} style={styles.group}>
                    <GroupHead count={group.items.length} dot={DOT[group.level]} label={VERDICT[group.level].label} />
                    <Rows>
                      {group.items.map((item) => (
                        <FavoriteRow item={item} key={item.mint} onOpen={open} />
                      ))}
                    </Rows>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.foot}>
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
  content: { marginTop: visibleGap(space.section, TITLE.below) },
  empty: { alignItems: 'center' },
  foot: { marginTop: space.section },
  group: { gap: space.sm },
  groups: { gap: space.section },
  page: { backgroundColor: color.paper, flex: 1 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    minHeight: size.row,
    paddingVertical: space.sm,
  },
  rowText: { flex: 1, minWidth: 0 },
})
