// The first launch, steps one and two: who Barkley is, then whether he may bark. Step three, the wallet result,
// lives in onboarding-guard.tsx because it loads data. Mockups: barkley-onboarding-mockups.png (11.12.).
import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HeroDog } from '@/features/barkley/screens/home-hero'
import { AppText, Barkley, Button, Chip, IconCircle, Row, Rows } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'

const APP_ICON = require('../../../../assets/images/icon.png')

/** Measured from the mockup: Barkley bigger than on the start page, the title under his chin. */
const WELCOME_DOG = 250
const WELCOME_DOG_TOP = 6
const WELCOME_TITLE_TOP = 236
const ALERTS_DOG = 200
const NOTE_ICON = 20
/** The app icon in an Android notification is a rounded square, not a circle. */
const NOTE_ICON_RADIUS = 6
/** Body text under a centred title stays in a readable column, whatever the phone's width. */
const TEXT_WIDTH = 320

/** A step: the page scrolls when the phone's text is big, and the buttons sit at the bottom otherwise. */
export function StepPage({ children, foot }: { children: ReactNode; foot: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + space.page }]}
      overScrollMode="never"
      style={styles.paper}
    >
      <StatusBar style="dark" />
      <View style={styles.grow}>{children}</View>
      <View style={styles.foot}>{foot}</View>
    </ScrollView>
  )
}

const WELCOME_ROWS = [
  { icon: 'search', subtitle: 'Paste any Solana token. A verdict in seconds.', title: 'Check before you buy' },
  { icon: 'wallet', subtitle: 'See what you hold and who can move it.', title: 'Guard your wallet' },
  { icon: 'bell', subtitle: 'A warning when a token you hold turns risky.', title: 'Get a bark when it matters' },
] as const

export function WelcomeStep({
  connecting,
  error,
  onConnect,
  onSkip,
}: {
  connecting: boolean
  /** One friendly sentence, already written for the user. */
  error: string | null
  onConnect: () => void
  onSkip: () => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <StepPage
      foot={
        <>
          <Button
            accessibilityHint="Opens your wallet app to prove the wallet is yours. Nothing is paid and nothing moves."
            label="Connect wallet"
            loading={connecting}
            onPress={onConnect}
          />
          <Button label="Just check tokens" onPress={onSkip} variant="text" />
          {error ? (
            <AppText color={color.high} style={styles.centred} variant="caption">
              {error}
            </AppText>
          ) : null}
          <AppText color={color.muted} style={styles.centred} variant="fine">
            Barkley reads public CoinGecko data. Not financial advice.
          </AppText>
        </>
      }
    >
      <View style={[styles.stage, { paddingTop: insets.top + WELCOME_TITLE_TOP }]}>
        <HeroDog size={WELCOME_DOG} top={insets.top + WELCOME_DOG_TOP} />
        <View style={styles.centre}>
          <AppText style={styles.centred} variant="title">
            Hi, I’m Barkley.
          </AppText>
          <AppText style={[styles.centred, styles.lead]} variant="body">
            I sniff Solana tokens before you buy them, and guard the ones you hold.
          </AppText>
        </View>
      </View>
      <View style={styles.sheet}>
        <Rows>
          {WELCOME_ROWS.map((row) => (
            <Row key={row.title} leading={<IconCircle icon={row.icon} />} subtitle={row.subtitle} title={row.title} />
          ))}
        </Rows>
      </View>
    </StepPage>
  )
}

/** What an alert will look like, so "Turn on alerts" says yes to something you have seen. */
function SampleAlert() {
  return (
    <View
      accessibilityLabel="Example alert. PEPE2 is now High risk. The creator minted 2B more tokens."
      accessible
      style={styles.note}
    >
      <View style={styles.noteTop}>
        <Image accessibilityIgnoresInvertColors source={APP_ICON} style={styles.noteIcon} />
        <AppText variant="label">Barkley</AppText>
        <AppText color={color.muted} variant="caption">
          now
        </AppText>
      </View>
      <AppText variant="rowTitle">PEPE2 is now High risk</AppText>
      <AppText color={color.muted} variant="caption">
        The creator minted 2B more tokens. Your share just got smaller.
      </AppText>
    </View>
  )
}

export function AlertsStep({ asking, onAllow, onSkip }: { asking: boolean; onAllow: () => void; onSkip: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <StepPage
      foot={
        <>
          <Button label="Turn on alerts" loading={asking} onPress={onAllow} />
          <Button label="Not now" onPress={onSkip} variant="text" />
        </>
      }
    >
      <View style={[styles.centre, { paddingTop: insets.top + space.page }]}>
        {/* The chip holds itself to the start; its own box lets the column centre it. */}
        <View>
          <Chip background={color.surface} icon="check" label="Wallet connected" tint={color.ink} />
        </View>
        <View style={styles.dog}>
          <Barkley height={ALERTS_DOG} pose="ready" />
        </View>
        <AppText style={styles.centred} variant="title">
          Want me to bark?
        </AppText>
        <AppText color={color.muted} style={[styles.centred, styles.lead]} variant="body">
          I check your tokens while the app is closed and warn you when one turns risky.
        </AppText>
      </View>
      <SampleAlert />
    </StepPage>
  )
}

export const stepStyles = StyleSheet.create({
  centre: { alignItems: 'center', paddingHorizontal: space.page },
  centred: { textAlign: 'center' },
  dog: { marginBottom: space.lg, marginTop: space.group },
  lead: { marginTop: space.sm, maxWidth: TEXT_WIDTH },
})

const styles = StyleSheet.create({
  ...stepStyles,
  foot: { gap: space.sm, paddingHorizontal: space.page, paddingTop: space.group },
  grow: { flex: 1 },
  note: {
    backgroundColor: color.white,
    borderRadius: radius.lg,
    gap: space.xs,
    marginHorizontal: space.page,
    marginTop: space.section,
    padding: space.lg,
  },
  noteIcon: { borderRadius: NOTE_ICON_RADIUS, height: NOTE_ICON, width: NOTE_ICON },
  noteTop: { alignItems: 'center', flexDirection: 'row', gap: space.sm, marginBottom: space.xs },
  page: { flexGrow: 1 },
  paper: { backgroundColor: color.paper },
  // The sheet's rounded edge lies over the blue by its own radius, as on the start page.
  sheet: {
    backgroundColor: color.paper,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -radius.xl,
    paddingHorizontal: space.page,
    paddingTop: space.page,
  },
  // No side padding here: the dog's 50% is measured inside it and would sit off centre. The text pads itself.
  stage: {
    backgroundColor: color.brand,
    overflow: 'hidden',
    paddingBottom: radius.xl + space.group,
  },
})
