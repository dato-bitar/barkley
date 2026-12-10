// Under the wallet: your tokens on the left (favorites, else what you checked last), new Solana tokens on the right.
// Slim on purpose: logo, ticker, verdict. The report has the rest one tap away.
import { type Href, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import type { RadarItem } from '@/features/barkley/data-access/barkley-api'
import { useRecentChecks, useWatchlist } from '@/features/barkley/data-access/local-store'
import { useRadar } from '@/features/barkley/data-access/use-barkley-queries'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { type ColumnItem, COLUMN_ROWS, leftColumn } from '@/features/barkley/util/home-view'
import { AppText, Button, Icon, Skeleton, Tap, TokenAvatar } from '@/features/ui'
import { verdictLook } from '@/features/ui/verdict-pill'
import { color, radius, space } from '@/features/ui/theme'

const AVATAR = 28
const ROW = 48
const SHORT: Record<string, string> = { high: 'High', medium: 'Med', low: 'Low', unknown: '–' }

function MiniPill({ level }: { level: ColumnItem['risk'] }) {
  const look = verdictLook(level)
  return (
    <View style={[styles.pill, { backgroundColor: look.stage }]}>
      <AppText color={look.ink} variant="chip">
        {SHORT[level]}
      </AppText>
    </View>
  )
}

function MiniRow({ item, favorite, last }: { item: ColumnItem; favorite: boolean; last: boolean }) {
  const router = useRouter()
  const label = item.symbol ?? item.name ?? shortAddress(item.mint)
  return (
    <Tap
      accessibilityLabel={`${label}, ${verdictLook(item.risk).label}`}
      onPress={() => router.push(`/token/${item.mint}` as Href)}
    >
      <View style={styles.row}>
        <TokenAvatar size={AVATAR} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />
        <View style={[styles.rowBody, last ? null : styles.rowLine]}>
          <View style={styles.ticker}>
            <AppText numberOfLines={1} style={styles.tickerText} variant="rowTitle">
              {label}
            </AppText>
            {favorite ? <Icon color={color.ink} name="starFill" size={12} /> : null}
          </View>
          <MiniPill level={item.risk} />
        </View>
      </View>
    </Tap>
  )
}

function Column({
  favorites,
  items,
  onSeeAll,
  title,
}: {
  favorites: Set<string>
  items: ColumnItem[]
  onSeeAll?: () => void
  title: string
}) {
  return (
    <View style={styles.column}>
      <AppText variant="label">{title}</AppText>
      <View>
        {items.map((item, index) => (
          <MiniRow favorite={favorites.has(item.mint)} item={item} key={item.mint} last={index === items.length - 1} />
        ))}
      </View>
      {onSeeAll ? <Button label="See all" onPress={onSeeAll} variant="text" /> : null}
    </View>
  )
}

function fromRadar(item: RadarItem): ColumnItem {
  return { imageUrl: item.imageUrl, mint: item.address, name: item.name, risk: item.risk, symbol: item.symbol }
}

function NewColumn({ favorites }: { favorites: Set<string> }) {
  const router = useRouter()
  const radar = useRadar('new')
  if (radar.isPending) {
    return (
      <View style={styles.column}>
        <AppText variant="label">New on Solana</AppText>
        <Skeleton height={ROW * COLUMN_ROWS} radius={radius.md} />
      </View>
    )
  }
  const items = (radar.data?.items ?? []).slice(0, COLUMN_ROWS).map(fromRadar)
  if (radar.error || items.length === 0) {
    return (
      <View style={styles.column}>
        <AppText variant="label">New on Solana</AppText>
        <AppText color={color.muted} variant="caption">
          {radar.error ? 'Could not load the newest tokens.' : 'No new tokens right now.'}
        </AppText>
        {radar.error ? <Button label="Try again" onPress={() => void radar.refetch()} variant="text" /> : null}
      </View>
    )
  }
  return (
    <Column
      favorites={favorites}
      items={items}
      onSeeAll={() => router.push('/radar?list=new' as Href)}
      title="New on Solana"
    />
  )
}

export function HomeColumns() {
  const router = useRouter()
  const watchlist = useWatchlist()
  const recent = useRecentChecks()
  const favorites = new Set(watchlist.map((item) => item.mint))
  const left = leftColumn(watchlist, recent)

  return (
    <View style={styles.columns}>
      {left ? (
        <Column
          favorites={favorites}
          items={left.items}
          onSeeAll={left.title === 'Favorites' ? () => router.push('/favorites' as Href) : undefined}
          title={left.title}
        />
      ) : null}
      <NewColumn favorites={favorites} />
    </View>
  )
}

const styles = StyleSheet.create({
  column: { flex: 1, gap: space.sm, minWidth: 0 },
  columns: { flexDirection: 'row', gap: space.page },
  pill: {
    alignItems: 'center',
    borderRadius: radius.full,
    minWidth: 44,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.sm, height: ROW },
  rowBody: { alignItems: 'center', alignSelf: 'stretch', flex: 1, flexDirection: 'row', gap: space.xs, minWidth: 0 },
  rowLine: { borderBottomColor: color.surface, borderBottomWidth: StyleSheet.hairlineWidth },
  ticker: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 4, minWidth: 0 },
  tickerText: { flexShrink: 1 },
})
