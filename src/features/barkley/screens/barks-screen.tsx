// Barks: what Barkley noticed while nobody was looking. Local inbox, newest first (FRONTEND-PLAN §4.4).
import { type Href, useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { runBarksCheck } from '@/features/barkley/data-access/barks'
import {
  type InboxBark,
  markAllBarksRead,
  markBarkRead,
  useBarksInbox,
  useBarksState,
  useWatchlist,
} from '@/features/barkley/data-access/local-store'
import { barkLook, barksCheckText, barkTokenRoute } from '@/features/barkley/util/barks-view'
import { timeAgo } from '@/features/barkley/util/format'
import { AppText, Button, EmptyState, GlassButton, IconCircle, Row, RowEnd, Rows, Sheet, Stage } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** The unread mark, next to the word "Unread" for a screen reader: colour is never the only signal. */
const DOT = 8

export function BarksScreen({
  /** A pushed page carries a back circle; as a tab root it does not. */
  showBack = true,
  /**
   * Mints the connected wallet holds. The wallet screen owns that list, so this screen takes it as a
   * parameter instead of reaching for the wallet: the route passes nothing until the wallet tab hands it over.
   */
  walletMints = [],
}: {
  showBack?: boolean
  walletMints?: readonly string[]
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const inbox = useBarksInbox()
  const watchlist = useWatchlist()
  const barksState = useBarksState()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const unread = inbox.filter((bark) => !bark.read).length

  async function checkNow() {
    if (busy) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await runBarksCheck({ walletMints, watchlistMints: watchlist.map((item) => item.mint) })
      setMessage(barksCheckText(result))
    } catch (error: unknown) {
      setMessage(`${formatError(error)} Barkley will try again next time.`)
    } finally {
      setBusy(false)
    }
  }

  function open(bark: InboxBark) {
    markBarkRead(bark.id)
    const route = barkTokenRoute(bark.url, bark.mint)
    if (route) router.push(route as Href)
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.section }} style={styles.page}>
      <Stage
        background={color.surface}
        bottomPad={space.section + space.lg}
        left={showBack ? <GlassButton icon="back" label="Back" onPress={() => router.back()} /> : null}
        right={
          unread > 0 ? (
            <Button
              accessibilityHint={`Marks ${unread} barks as read`}
              label="Mark all read"
              onPress={markAllBarksRead}
              variant="text"
            />
          ) : null
        }
      >
        <View style={styles.head}>
          <AppText variant="title">Barks</AppText>
          <AppText color={color.muted} variant="caption">
            Warnings about your wallet and your favorites
          </AppText>
        </View>
      </Stage>
      {/* Never two Barkleys on one screen: the empty state already shows him asleep in the circle. */}
      <Sheet>
        <View style={styles.body}>
          {inbox.length === 0 ? (
            <EmptyState pose="sleep" text="I’ll bark if something happens." title="All quiet." />
          ) : (
            <Rows>
              {inbox.map((bark) => (
                <BarkRow bark={bark} key={bark.id} onPress={() => open(bark)} />
              ))}
            </Rows>
          )}
          <View style={styles.check}>
            <Button
              label={busy ? 'Checking…' : 'Check now'}
              loading={busy}
              onPress={() => void checkNow()}
              variant="secondary"
            />
            {message ? <AppText variant="body">{message}</AppText> : null}
            <AppText color={color.muted} variant="caption">
              {barksState.lastCheckedAt
                ? `Last checked ${timeAgo(barksState.lastCheckedAt)}. Checks run on this phone.`
                : 'Checks run on this phone. Nothing about your wallet is stored on a server.'}
            </AppText>
          </View>
        </View>
      </Sheet>
    </ScrollView>
  )
}

function BarkRow({ bark, onPress }: { bark: InboxBark; onPress: () => void }) {
  const look = barkLook(bark.kind)
  const favorites = useWatchlist()

  return (
    <Row
      favorite={favorites.some((entry) => entry.mint === bark.mint)}
      leading={<IconCircle icon={look.icon} variant={look.variant} />}
      onPress={onPress}
      subtitle={bark.body}
      title={bark.title}
      trailing={
        <RowEnd>
          <AppText color={color.muted} variant="caption">
            {timeAgo(bark.createdAt)}
          </AppText>
          {bark.read ? null : <View style={styles.dot} />}
        </RowEnd>
      }
      trailingLabel={bark.read ? undefined : 'Unread'}
    />
  )
}

const styles = StyleSheet.create({
  body: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  check: { gap: space.md },
  dot: { backgroundColor: color.ink, borderRadius: radius.full, height: DOT, width: DOT },
  head: { gap: space.sm, marginTop: space.md, maxWidth: 290 },
  page: { backgroundColor: color.paper },
})
