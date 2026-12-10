// Nothing connected yet. The same build as the connected page: avatar top left, a card where the verdict
// card will be, then the one black button. Checking a foreign wallet lives in the start page's search field.
import type { Address } from '@solana/kit'
import { StatusBar } from 'expo-status-bar'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountButton } from '@/features/barkley/ui/account-button'
import { BarkleyCard } from '@/features/barkley/ui/barkley-card'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { SAMPLE_WALLET } from '@/features/barkley/util/wallet-sample'
import { AppText, Button } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'

/** Measured from the design: the card is taller than the verdict card, and he stands further out. */
const CARD_HEIGHT = 210
const DOG = { fadeHeight: 80, height: 230, overhang: 0.86, top: 12 }
const TEXT_LEFT = 22
const TEXT_TOP = 68
/** The sentence stays left of him, whatever the phone's width. */
const TEXT_WIDTH = 200

export function WalletConnect({
  connecting,
  error,
  onConnect,
  onOpenDrawer,
  onView,
}: {
  connecting: boolean
  /** One friendly sentence, already written for the user. */
  error: string | null
  onConnect: () => void
  onOpenDrawer: () => void
  onView: (owner: Address) => void
}) {
  const insets = useSafeAreaInsets()

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: size.dock + space.page + insets.bottom + space.section }}
      style={styles.page}
    >
      <StatusBar style="dark" />
      <View style={[styles.body, { paddingTop: insets.top }]}>
        <View style={styles.top}>
          <AccountButton onPaper onPress={onOpenDrawer} />
        </View>
        <BarkleyCard background={color.surface} dog={{ ...DOG, pose: 'ready' }} height={CARD_HEIGHT}>
          <View style={styles.cardText}>
            <AppText variant="name">Guard your</AppText>
            <AppText variant="name">wallet</AppText>
            <AppText color={color.muted} style={styles.cardNote} variant="caption">
              Barkley checks every token in it.
            </AppText>
          </View>
        </BarkleyCard>

        <View style={styles.actions}>
          <Button
            accessibilityHint="Opens your wallet app to prove the wallet is yours. Nothing is paid and nothing moves."
            label="Connect wallet"
            loading={connecting}
            onPress={onConnect}
          />
          <Button label="Try a sample wallet" onPress={() => onView(SAMPLE_WALLET)} variant="text" />
        </View>

        <View style={styles.fine}>
          {error ? (
            <AppText color={color.high} style={styles.centred} variant="caption">
              {error}
            </AppText>
          ) : null}
          <AppText color={color.muted} style={styles.centred} variant="caption">
            Connecting asks you to sign one message.
          </AppText>
          <AppText color={color.muted} style={styles.centred} variant="caption">
            It moves nothing and costs nothing.
          </AppText>
        </View>
        <View style={styles.credit}>
          <CoinGeckoCredit />
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  actions: { gap: space.sm, marginTop: space.group },
  body: { paddingHorizontal: space.page },
  cardNote: { marginTop: space.sm },
  cardText: { flex: 1, maxWidth: TEXT_LEFT + TEXT_WIDTH, paddingLeft: TEXT_LEFT, paddingTop: TEXT_TOP },
  centred: { textAlign: 'center' },
  credit: { marginTop: space.section },
  fine: { gap: space.xs, marginTop: space.group },
  page: { backgroundColor: color.paper, flex: 1 },
  top: { height: size.buttonSmall, justifyContent: 'center', marginBottom: space.group, marginTop: space.xs },
})
