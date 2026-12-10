// The blue top of the start page: who you are (opens the side drawer), Barkley big in the middle, and his question.
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { shortAddress } from '@/features/barkley/ui/risk-style'
import { AppText, Icon, Stage, Tap } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'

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
const AVATAR = 36

function AccountName({ address }: { address: Address }) {
  const skr = useGetPrimarySkrDomain(address)
  return (
    <AppText numberOfLines={1} style={styles.name} variant="rowTitle">
      {skr.data ?? shortAddress(address)}
    </AppText>
  )
}

/** Avatar and name; without a wallet just the avatar. Either way it opens the drawer. */
function AccountButton({ onPress }: { onPress: () => void }) {
  const { account } = useMobileWallet()
  return (
    <Tap accessibilityLabel="Open menu: profile, favorites, settings, accounts" onPress={onPress}>
      <View style={styles.account}>
        <View style={styles.avatar}>
          <Icon color={color.ink} name="user" size={18} />
        </View>
        {account ? <AccountName address={account.address} /> : null}
      </View>
    </Tap>
  )
}

/** Barkley fades into the blue towards the title, so the title stays readable in front of him. */
function Hero() {
  return (
    <View pointerEvents="none" style={styles.hero}>
      <Image accessibilityIgnoresInvertColors source={HERO} style={styles.heroImage} />
      <Svg height={HERO_SIZE} style={StyleSheet.absoluteFill} width={HERO_SIZE}>
        <Defs>
          <LinearGradient id="heroFade" x1="0" x2="0" y1="0" y2="1">
            <Stop offset={FADE_FROM} stopColor={color.brand} stopOpacity={0} />
            <Stop offset={FADE_TO} stopColor={color.brand} stopOpacity={0.8} />
            <Stop offset={1} stopColor={color.brand} stopOpacity={0.8} />
          </LinearGradient>
        </Defs>
        <Rect fill="url(#heroFade)" height={HERO_SIZE} width={HERO_SIZE} x={0} y={0} />
      </Svg>
    </View>
  )
}

export function HomeHero({ onOpenDrawer }: { onOpenDrawer: () => void }) {
  return (
    <Stage background={color.brand} bottomPad={UNDER_TITLE + radius.xl} left={<AccountButton onPress={onOpenDrawer} />}>
      <View style={styles.body}>
        <Hero />
        <AppText style={styles.title} variant="title">
          What should I sniff?
        </AppText>
      </View>
    </Stage>
  )
}

const styles = StyleSheet.create({
  account: { alignItems: 'center', flexDirection: 'row', gap: space.sm, maxWidth: 220 },
  avatar: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radius.full,
    height: AVATAR,
    justifyContent: 'center',
    width: AVATAR,
  },
  body: { alignItems: 'center', paddingTop: ABOVE_TITLE },
  hero: {
    height: HERO_SIZE,
    left: '50%',
    marginLeft: -HERO_SIZE / 2,
    position: 'absolute',
    top: HERO_TOP,
    width: HERO_SIZE,
  },
  heroImage: { height: HERO_SIZE, width: HERO_SIZE },
  name: { flexShrink: 1 },
  title: { textAlign: 'center' },
})
