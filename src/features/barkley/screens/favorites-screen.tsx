// Favorites: every token you starred, with the verdict from your last check. Tap to open, star to remove.
import { type Href, useRouter } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { removeFromWatchlist, useWatchlist } from '@/features/barkley/data-access/local-store'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { timeAgo } from '@/features/barkley/util/format'
import {
  AppText,
  EmptyState,
  GlassButton,
  Icon,
  Row,
  Rows,
  Sheet,
  Stage,
  Tap,
  TokenAvatar,
  VerdictPill,
} from '@/features/ui'
import { color, space, VERDICT } from '@/features/ui/theme'

export function FavoritesScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const favorites = useWatchlist()

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.section }} style={styles.page}>
      <Stage
        background={color.surface}
        bottomPad={space.section + space.lg}
        left={<GlassButton icon="back" label="Back" onPress={() => router.back()} />}
      >
        <View style={styles.head}>
          <AppText variant="title">Favorites</AppText>
          <AppText color={color.muted} variant="caption">
            {favorites.length === 1 ? '1 token' : `${favorites.length} tokens`}
          </AppText>
        </View>
      </Stage>
      <Sheet>
        <View style={styles.body}>
          {favorites.length === 0 ? (
            <EmptyState
              pose="sleep"
              text="Tap the star on a token's report to keep it here."
              title="No favorites yet"
            />
          ) : (
            <Rows>
              {favorites.map((item) => (
                <Row
                  key={item.mint}
                  leading={<TokenAvatar size={40} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />}
                  onPress={() => router.push(`/token/${item.mint}` as Href)}
                  subtitle={`Added ${timeAgo(item.addedAt)}`}
                  title={item.symbol ?? item.name ?? shortAddress(item.mint)}
                  trailing={
                    <View style={styles.trailing}>
                      <VerdictPill level={item.lastRisk} />
                      <Tap
                        accessibilityLabel={`Remove ${item.symbol ?? 'token'} from favorites`}
                        onPress={() => removeFromWatchlist(item.mint)}
                      >
                        <View style={styles.star}>
                          <Icon color={color.ink} name="starFill" size={20} />
                        </View>
                      </Tap>
                    </View>
                  }
                  trailingLabel={VERDICT[item.lastRisk].label}
                />
              ))}
            </Rows>
          )}
        </View>
      </Sheet>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  head: { gap: space.xs, marginTop: space.md },
  page: { backgroundColor: color.paper },
  star: { alignItems: 'center', height: 44, justifyContent: 'center', width: 36 },
  trailing: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
})
