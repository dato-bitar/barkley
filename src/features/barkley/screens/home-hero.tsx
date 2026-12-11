// The blue top of the start page: who you are (opens the side drawer), Barkley big in the middle, and his question.
import { Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { AccountButton } from '@/features/barkley/ui/account-button'
import { AppText, Stage } from '@/features/ui'
import { color, radius } from '@/features/ui/theme'

const HERO = require('../../../../assets/barkley/hero-ready.png')

/** Barkley's size in the blue, and how far above the title his head starts. */
const HERO_SIZE = 216
const HERO_TOP = -40
/** Room above the title for his head; the title sits 20 above the sheet's edge. */
const ABOVE_TITLE = 84
const UNDER_TITLE = 20
/** Where his fade starts and ends, measured from the top of the picture. */
const FADE_FROM = 0.52
const FADE_TO = 0.78

/** Barkley fades into the blue towards the title, so the title stays readable in front of him. The welcome uses him too. */
export function HeroDog({ size = HERO_SIZE, top = HERO_TOP }: { size?: number; top?: number }) {
  return (
    <View pointerEvents="none" style={[styles.hero, { height: size, marginLeft: -size / 2, top, width: size }]}>
      <Image accessibilityIgnoresInvertColors source={HERO} style={{ height: size, width: size }} />
      <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
        <Defs>
          <LinearGradient id="heroFade" x1="0" x2="0" y1="0" y2="1">
            <Stop offset={FADE_FROM} stopColor={color.brand} stopOpacity={0} />
            <Stop offset={FADE_TO} stopColor={color.brand} stopOpacity={0.8} />
            <Stop offset={1} stopColor={color.brand} stopOpacity={0.8} />
          </LinearGradient>
        </Defs>
        <Rect fill="url(#heroFade)" height={size} width={size} x={0} y={0} />
      </Svg>
    </View>
  )
}

export function HomeHero({ onOpenDrawer }: { onOpenDrawer: () => void }) {
  return (
    <Stage background={color.brand} bottomPad={UNDER_TITLE + radius.xl} left={<AccountButton onPress={onOpenDrawer} />}>
      <View style={styles.body}>
        <HeroDog />
        <AppText style={styles.title} variant="title">
          What should I sniff?
        </AppText>
      </View>
    </Stage>
  )
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', paddingTop: ABOVE_TITLE },
  hero: { left: '50%', position: 'absolute' },
  title: { textAlign: 'center' },
})
