// Welcome, once: who Barkley is and the two ways in (FRONTEND-PLAN §4.0).
// The one screen where the brand colour carries the stage and Barkley says hello.
import { type Href, useRouter } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { setWelcomeSeen } from '@/features/barkley/data-access/local-store'
import { AppText, Button, IconCircle, LogoMark, Sheet, Stage } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, space } from '@/features/ui/theme'

const PROMISES: readonly { icon: IconName; text: string; title: string }[] = [
  { icon: 'search', text: 'Paste an address and get a verdict in seconds.', title: 'Check any Solana token' },
  { icon: 'wallet', text: 'See what you hold and who can move it.', title: 'Guard your wallet' },
  {
    icon: 'bell',
    text: 'A warning when a token you own turns bad.',
    title: 'Get a bark when something’s wrong',
  },
]

export function WelcomeScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  const leave = (to: string) => {
    setWelcomeSeen(true)
    router.replace(to as Href)
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.section }} style={styles.page}>
      <Stage background={color.brand} bottomPad={space.section + space.lg}>
        <View style={styles.brand}>
          <LogoMark size={28} />
          <AppText variant="voice">Barkley</AppText>
        </View>
        <View style={styles.head}>
          <AppText variant="title">Check before you buy</AppText>
        </View>
      </Stage>
      <Sheet barkley={{ pose: 'ready' }}>
        <View style={styles.body}>
          <View style={styles.list}>
            {PROMISES.map((promise) => (
              <View key={promise.title} style={styles.promise}>
                <IconCircle icon={promise.icon} />
                <View style={styles.promiseText}>
                  <AppText variant="rowTitle">{promise.title}</AppText>
                  <AppText color={color.muted} variant="caption">
                    {promise.text}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.actions}>
            <Button label="Start checking" onPress={() => leave('/')} />
            <Button label="Connect wallet" onPress={() => leave('/wallet')} variant="secondary" />
          </View>
          <AppText color={color.muted} style={styles.footer} variant="caption">
            Barkley reads public CoinGecko data. Not financial advice.
          </AppText>
        </View>
      </Sheet>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  body: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  brand: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginTop: space.md },
  footer: { textAlign: 'center' },
  head: { marginTop: space.page, maxWidth: 290 },
  list: { gap: space.lg },
  page: { backgroundColor: color.paper },
  promise: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  promiseText: { flex: 1, minWidth: 0 },
})
