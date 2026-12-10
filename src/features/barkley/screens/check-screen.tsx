// Check (home): Barkley in the blue asks "What should I sniff?", the sheet below holds the search field,
// your wallet at a glance, your tokens and the newest on Solana (decided step by step, FRONTEND-PLAN §10).
import * as Clipboard from 'expo-clipboard'
import * as Linking from 'expo-linking'
import { type Href, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useRecentChecks } from '@/features/barkley/data-access/local-store'
import { useTokenSearch } from '@/features/barkley/data-access/use-barkley-queries'
import { HomeColumns } from '@/features/barkley/screens/home-columns'
import { HomeHero } from '@/features/barkley/screens/home-hero'
import { HomeWallet } from '@/features/barkley/screens/home-wallet'
import { SideDrawer } from '@/features/barkley/screens/side-drawer'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { timeAgo } from '@/features/barkley/util/format'
import { parseTokenInput } from '@/features/barkley/util/parse-token-input'
import {
  AppText,
  Chevron,
  Chip,
  Row,
  Rows,
  SearchField,
  Sheet,
  SkeletonRows,
  Tap,
  TokenAvatar,
  VerdictPill,
} from '@/features/ui'
import { color, size, space, VERDICT } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** CoinGecko asks for a linked credit wherever its data is shown. */
const COINGECKO_API = 'https://www.coingecko.com/en/api'
/** Lets a tap on a recent check land before the list hides on blur. */
const BLUR_DELAY_MS = 150
const RECENT_IN_SEARCH = 5

function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

function SearchResults({ input, open }: { input: string; open: (mint: string) => void }) {
  const mint = parseTokenInput(input)
  const term = useDebounced(mint ? '' : input.trim(), 350)
  const search = useTokenSearch(term)
  if (mint) {
    return (
      <Rows>
        <Row
          leading={<TokenAvatar size={40} />}
          onPress={() => open(mint)}
          subtitle={shortAddress(mint)}
          title="Check this address"
          trailing={<Chevron />}
        />
      </Rows>
    )
  }
  // One letter matches half of Solana, so the search waits — and says so instead of showing an endless skeleton.
  if (term.length < 2)
    return (
      <AppText color={color.muted} variant="caption">
        Type at least 2 letters
      </AppText>
    )
  if (search.isPending) return <SkeletonRows count={3} />
  if (search.error)
    return (
      <AppText color={color.muted} variant="caption">
        {formatError(search.error)}
      </AppText>
    )
  if (!search.data?.length)
    return (
      <AppText
        color={color.muted}
        variant="caption"
      >{`No Solana token found for “${term}”. Try the full address.`}</AppText>
    )
  return (
    <Rows>
      {search.data.map((hit) => (
        <Row
          key={hit.address}
          leading={<TokenAvatar size={40} symbol={hit.symbol ?? undefined} uri={hit.imageUrl ?? undefined} />}
          onPress={() => open(hit.address)}
          subtitle={`${hit.symbol ?? '?'}, ${formatUsdCompact(hit.liquidityUsd)} in the pool`}
          title={hit.name ?? shortAddress(hit.address)}
          trailing={
            hit.possibleCopycat ? (
              <Chip background={color.high} icon="high" label="Possible copycat" tint={color.white} />
            ) : hit.listedOnCoinGecko ? (
              <Chip background={color.surface} icon="sealCheck" label="Listed" tint={color.ink} />
            ) : undefined
          }
          trailingLabel={
            hit.possibleCopycat ? 'Possible copycat' : hit.listedOnCoinGecko ? 'Listed on CoinGecko' : undefined
          }
        />
      ))}
    </Rows>
  )
}

/** What you checked last, shown while the search field is focused and still empty. */
function RecentInSearch({ open }: { open: (mint: string) => void }) {
  const recent = useRecentChecks().slice(0, RECENT_IN_SEARCH)
  if (recent.length === 0) {
    return (
      <AppText color={color.muted} variant="caption">
        Paste an address, scan a QR code or type a name.
      </AppText>
    )
  }
  return (
    <View style={styles.group}>
      <AppText color={color.muted} variant="label">
        Recently checked
      </AppText>
      <Rows>
        {recent.map((item) => (
          <Row
            key={item.mint}
            leading={<TokenAvatar size={40} symbol={item.symbol ?? undefined} uri={item.imageUrl ?? undefined} />}
            onPress={() => open(item.mint)}
            subtitle={timeAgo(item.checkedAt)}
            title={item.symbol ?? item.name ?? shortAddress(item.mint)}
            trailing={<VerdictPill level={item.risk} />}
            trailingLabel={VERDICT[item.risk].label}
          />
        ))}
      </Rows>
    </View>
  )
}

function Footer() {
  return (
    <View style={styles.footer}>
      <AppText color={color.muted} variant="caption">
        Not financial advice.
      </AppText>
      <Tap
        accessibilityLabel="Powered by CoinGecko API, opens coingecko.com"
        accessibilityRole="link"
        onPress={() => void Linking.openURL(COINGECKO_API).catch(() => undefined)}
      >
        <AppText style={styles.link} variant="label">
          Powered by CoinGecko API
        </AppText>
      </Tap>
    </View>
  )
}

export function CheckScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [input, setInput] = useState('')
  const [focused, setFocused] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const open = (mint: string) => router.push(`/token/${mint}` as Href)

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current)
    },
    [],
  )

  async function paste() {
    try {
      const text = await Clipboard.getStringAsync()
      const mint = parseTokenInput(text)
      if (mint) open(mint)
      else setInput(text)
    } catch {
      // No clipboard, or the phone refused it: the user can still type.
    }
  }

  const onFocus = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current)
    setFocused(true)
  }
  const onBlur = () => {
    blurTimer.current = setTimeout(() => setFocused(false), BLUR_DELAY_MS)
  }

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: size.dock + space.page + insets.bottom + space.section }}
        keyboardShouldPersistTaps="handled"
        style={styles.page}
      >
        <HomeHero onOpenDrawer={() => setDrawer(true)} />
        {/* The field opens the sheet, so what you type and what Barkley finds share one surface. */}
        <Sheet>
          <View style={styles.sheet}>
            <SearchField
              onBlur={onBlur}
              onChangeText={setInput}
              onFocus={onFocus}
              onPaste={() => void paste()}
              onScan={() => router.push('/scan' as Href)}
              value={input}
            />
            {input.trim() ? (
              <SearchResults input={input} open={open} />
            ) : focused ? (
              <RecentInSearch open={open} />
            ) : (
              <View style={styles.blocks}>
                <HomeWallet />
                <HomeColumns />
                <Footer />
              </View>
            )}
          </View>
        </Sheet>
      </ScrollView>
      <SideDrawer onClose={() => setDrawer(false)} open={drawer} />
    </View>
  )
}

const styles = StyleSheet.create({
  /** Field to wallet: 16 plus the big numeral's own top space reads as the 20 above the field. */
  blocks: { gap: space.section, marginTop: -space.xs },
  footer: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, justifyContent: 'center' },
  group: { gap: space.sm },
  link: { textDecorationLine: 'underline' },
  page: { backgroundColor: color.paper, flex: 1 },
  sheet: { gap: space.lg, paddingHorizontal: space.page, paddingTop: space.page },
})
