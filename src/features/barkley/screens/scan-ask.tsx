// The Scan route without a camera: either Barkley has not asked yet, or Android said no for good.
// Paper, not the camera's dark, because there is nothing to look through here — only one decision to make.
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AppText, BarkleyHead, Button, GlassButton } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space } from '@/features/ui/theme'

/** Same two words everywhere, so the paper page and the camera page say the same thing. */
const PASTE_LABEL = 'Paste address instead'

const WORDS = {
  allowed: {
    button: 'Allow camera',
    text: 'Only to read QR codes. Nothing is saved.',
    title: 'Barkley needs your camera.',
  },
  denied: { button: 'Open settings', text: 'Turn it on in Android settings.', title: 'Camera is off for Barkley.' },
} as const

export function ScanAsk({
  /** True once Android will not ask again: then the only way on is the system settings. */
  denied,
  error,
  onAllow,
  onPaste,
}: {
  denied: boolean
  error: string | null
  onAllow: () => void
  onPaste: () => void
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const words = denied ? WORDS.denied : WORDS.allowed

  return (
    <View style={[styles.page, { paddingBottom: insets.bottom + space.page, paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        <GlassButton icon="back" label="Back" onPress={() => router.back()} surface />
      </View>

      <View style={styles.middle}>
        <BarkleyHead pose="ready" size={size.barkleyCircle} />
        <View style={styles.words}>
          <AppText style={styles.centred} variant="name">
            {words.title}
          </AppText>
          <AppText color={color.muted} style={styles.centred} variant="body">
            {words.text}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        {error ? (
          <AppText color={color.muted} style={styles.centred} variant="caption">
            {error}
          </AppText>
        ) : null}
        <Button label={words.button} onPress={denied ? () => void Linking.openSettings() : onAllow} />
        <Button label={PASTE_LABEL} onPress={onPaste} variant="text" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  actions: { gap: space.sm },
  centred: { textAlign: 'center' },
  middle: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  page: { backgroundColor: color.paper, flex: 1, paddingHorizontal: space.page },
  top: { height: size.buttonSmall, justifyContent: 'center', marginTop: space.xs },
  /** 24 from his circle to the title, measured from the capitals, and 12 inside the two lines. */
  words: {
    gap: visibleGap(space.md, inkInset('name').below, inkInset('body').above),
    marginTop: visibleGap(space.group, 0, inkInset('name').above),
  },
})
