// The side drawer behind the avatar: who you are, your places, your accounts, sign out (like Phantom or X).
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import { type Href, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'

import { useSelectAccount } from '@/features/barkley/data-access/use-select-account'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { AppText, Icon, Tap } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, radius, space, type as typeScale } from '@/features/ui/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'

const MAX_WIDTH = 320
const SIDE_GAP = 72
const COPIED_MS = 1800

/** Material's drawer motion: a decelerating open, a shorter accelerating close. */
const OPEN = { duration: 300, easing: Easing.bezier(0.05, 0.7, 0.1, 1) }
const CLOSE = { duration: 200, easing: Easing.bezier(0.3, 0, 0.8, 0.15) }
/** A swipe left closes past a third of the panel, or earlier when it is quick. */
const CLOSE_SHARE = 1 / 3
const CLOSE_SPEED = 600
/** Horizontal travel before the swipe takes over; vertical travel first leaves the list scrolling. */
const SWIPE_SLOP = 12

const PLACES: readonly { icon: IconName; label: string; to: string }[] = [
  { icon: 'star', label: 'Favorites', to: '/favorites' },
  { icon: 'gear', label: 'Settings', to: '/settings' },
  { icon: 'info', label: 'How Barkley checks', to: '/how' },
  { icon: 'lock', label: 'Privacy', to: '/privacy' },
]

function Item({
  icon,
  label,
  onPress,
  tint = color.ink,
}: {
  icon: IconName
  label: string
  onPress: () => void
  tint?: string
}) {
  return (
    <Tap accessibilityLabel={label} onPress={onPress}>
      <View style={styles.item}>
        <Icon color={tint} name={icon} size={22} />
        <AppText color={tint} variant="rowTitle">
          {label}
        </AppText>
      </View>
    </Tap>
  )
}

function Who({ address }: { address: Address }) {
  const skr = useGetPrimarySkrDomain(address)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(address)
      setCopied(true)
    } catch {
      // No clipboard: the address stays visible to read off.
    }
  }
  return (
    <View style={styles.who}>
      <View style={styles.bigAvatar}>
        <Icon color={color.ink} name="user" size={26} />
      </View>
      <View style={styles.whoText}>
        <AppText numberOfLines={1} variant="voice">
          {skr.data ?? shortAddress(address)}
        </AppText>
        <Tap accessibilityLabel="Copy wallet address" onPress={() => void copy()}>
          <View style={styles.address}>
            <AppText color={color.muted} style={typeScale.mono}>
              {copied ? 'Copied' : shortAddress(address)}
            </AppText>
            <Icon color={color.muted} name="copy" size={16} />
          </View>
        </Tap>
      </View>
    </View>
  )
}

function Accounts({ onDone }: { onDone: () => void }) {
  const wallet = useSelectAccount(onDone)

  return (
    <View style={styles.section}>
      <AppText color={color.muted} variant="label">
        Accounts
      </AppText>
      {wallet.accounts.map((item) => (
        <Tap
          accessibilityLabel={`Use ${shortAddress(item.address)}`}
          key={item.address}
          onPress={() => wallet.select(item.address)}
        >
          <View style={styles.accountRow}>
            <AppText style={[typeScale.mono, styles.grow]}>{item.label ?? shortAddress(item.address)}</AppText>
            {item.address === wallet.account?.address ? <Icon color={color.ink} name="check" size={20} /> : null}
          </View>
        </Tap>
      ))}
      <Item icon="wallet" label="Use another wallet" onPress={wallet.connectOther} />
      <Item icon="back" label="Sign out" onPress={wallet.signOut} tint={color.high} />
      {wallet.error ? (
        <AppText color={color.high} variant="caption">
          {wallet.error}
        </AppText>
      ) : null}
    </View>
  )
}

export function SideDrawer({ onClose, open }: { onClose: () => void; open: boolean }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { account } = useMobileWallet()
  const panel = Math.min(MAX_WIDTH, width - SIDE_GAP)
  // The modal stays up until the panel has slid out, so closing is seen and not cut off.
  const [mounted, setMounted] = useState(open)
  /** 0 is closed, 1 is open; a finger on the panel moves it through the same value. */
  const shown = useSharedValue(0)
  if (open && !mounted) setMounted(true)
  // A close that finishes just after a reopen must not take the modal down.
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  }, [open])
  const unmountIfClosed = useCallback(() => {
    if (!openRef.current) setMounted(false)
  }, [])

  useEffect(() => {
    if (open) {
      shown.set(withTiming(1, OPEN))
      return
    }
    shown.set(
      withTiming(0, CLOSE, (finished) => {
        if (finished) scheduleOnRN(unmountIfClosed)
      }),
    )
  }, [open, shown, unmountIfClosed])

  const swipe = Gesture.Pan()
    .activeOffsetX([-SWIPE_SLOP, SWIPE_SLOP])
    .failOffsetY([-SWIPE_SLOP, SWIPE_SLOP])
    .onUpdate((event) => {
      shown.set(Math.min(1, Math.max(0, 1 + event.translationX / panel)))
    })
    .onEnd((event) => {
      if (shown.get() < 1 - CLOSE_SHARE || event.velocityX < -CLOSE_SPEED) scheduleOnRN(onClose)
      else shown.set(withSpring(1, { dampingRatio: 1, duration: 260 }))
    })

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -panel * (1 - shown.get()) }] }))
  const dim = useAnimatedStyle(() => ({ opacity: shown.get() }))
  const go = (to: string) => {
    onClose()
    router.push(to as Href)
  }

  return (
    <Modal animationType="none" onRequestClose={onClose} statusBarTranslucent transparent visible={mounted}>
      {/* A modal is its own window on Android: gestures inside it need their own root. */}
      <GestureHandlerRootView style={styles.grow}>
        <GestureDetector gesture={swipe}>
          <View style={styles.grow}>
            <Animated.View style={[styles.scrim, dim]}>
              <Pressable accessibilityLabel="Close menu" onPress={onClose} style={styles.grow} />
            </Animated.View>
            <Animated.View
              style={[
                styles.panel,
                { paddingBottom: insets.bottom + space.lg, paddingTop: insets.top + space.lg, width: panel },
                slide,
              ]}
            >
              <ScrollView contentContainerStyle={styles.content}>
                {account ? (
                  <Who address={account.address} />
                ) : (
                  <Item icon="wallet" label="Connect wallet" onPress={() => go('/wallet')} />
                )}
                <View style={styles.rule} />
                <View style={styles.section}>
                  {PLACES.map((place) => (
                    <Item icon={place.icon} key={place.to} label={place.label} onPress={() => go(place.to)} />
                  ))}
                </View>
                {account ? (
                  <>
                    <View style={styles.rule} />
                    <Accounts onDone={onClose} />
                  </>
                ) : null}
              </ScrollView>
            </Animated.View>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  accountRow: { alignItems: 'center', flexDirection: 'row', gap: space.sm, minHeight: 44 },
  address: { alignItems: 'center', flexDirection: 'row', gap: space.xs, minHeight: 32 },
  bigAvatar: {
    alignItems: 'center',
    backgroundColor: color.brand,
    borderRadius: radius.full,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  content: { gap: space.lg, paddingHorizontal: space.page },
  grow: { flex: 1 },
  item: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: 48 },
  panel: {
    backgroundColor: color.paper,
    borderBottomRightRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    bottom: 0,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  rule: { backgroundColor: color.surface, height: StyleSheet.hairlineWidth },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(22,21,18,0.38)' },
  section: { gap: space.xs },
  who: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  whoText: { flex: 1, gap: 2, minWidth: 0 },
})
