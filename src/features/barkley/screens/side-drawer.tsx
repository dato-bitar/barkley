// The side drawer behind the avatar: who you are, your places, your accounts, sign out (like Phantom or X).
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import { type Href, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { shortAddress } from '@/features/barkley/ui/risk-style'
import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'
import { AppText, Icon, Tap } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, motion, radius, space, type as typeScale } from '@/features/ui/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'

const MAX_WIDTH = 320
const SIDE_GAP = 72
const COPIED_MS = 1800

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
  const { account, accounts, connect, disconnect, store } = useMobileWallet()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** One wallet round trip at a time: a second tap would open a second wallet session and fail. */
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone()
    } catch (caught: unknown) {
      setError(walletConnectErrorText(caught))
    } finally {
      setBusy(false)
    }
  }

  /** The wallet authorized several accounts: picking one makes it the selected account of that authorization. */
  const select = (address: Address) =>
    run(async () => {
      const auth = await store.fetch()
      const next = auth?.accounts.find((item) => item.address === address)
      if (!auth || !next) throw new Error('This account is no longer authorized.')
      await store.persist({ ...auth, selectedAccount: next })
    })

  return (
    <View style={styles.section}>
      <AppText color={color.muted} variant="label">
        Accounts
      </AppText>
      {(accounts ?? []).map((item) => (
        <Tap
          accessibilityLabel={`Use ${shortAddress(item.address)}`}
          key={item.address}
          onPress={() => void select(item.address)}
        >
          <View style={styles.accountRow}>
            <AppText style={[typeScale.mono, styles.grow]}>{item.label ?? shortAddress(item.address)}</AppText>
            {item.address === account?.address ? <Icon color={color.ink} name="check" size={20} /> : null}
          </View>
        </Tap>
      ))}
      <Item icon="wallet" label="Use another wallet" onPress={() => void run(connect)} />
      <Item icon="back" label="Sign out" onPress={() => void run(disconnect)} tint={color.high} />
      {error ? (
        <AppText color={color.high} variant="caption">
          {error}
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
  const offset = useSharedValue(open ? 0 : -panel)

  useEffect(() => {
    offset.value = withTiming(open ? 0 : -panel, { duration: motion.page })
  }, [offset, open, panel])

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))
  const go = (to: string) => {
    onClose()
    router.push(to as Href)
  }

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible={open}>
      <Pressable accessibilityLabel="Close menu" onPress={onClose} style={styles.scrim} />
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
