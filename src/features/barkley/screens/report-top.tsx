// The top of a token's page: the bar that stays put while you scroll, and who the token is.
// No title in the bar — name and logo stand right below it, big (token_art.py, step 2 and 3).
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Share, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { addToWatchlist, removeFromWatchlist, useWatchlist } from '@/features/barkley/data-access/local-store'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { redFlagText, scoreEvidence, tickerIfDifferent } from '@/features/barkley/util/format'
import { marketCapText } from '@/features/barkley/util/report-view'
import { AppText, GlassButton, Icon, Tap, TokenAvatar } from '@/features/ui'
import { inkInset } from '@/features/ui/ink'
import { color, size, space, VERDICT } from '@/features/ui/theme'

/** Measured from the design: the logo, the address pill, and the gap from the logo to the words. */
const LOGO = 56
const PILL_HEIGHT = 26
const PILL_RADIUS = 13
const PILL_ICON = 14
const LOGO_GAP = 14
/** The name's line and the pill end flush with the logo, so the gap between them is the name's own slack. */
const NAME_GAP = inkInset('tokenName').above
const COLUMN = 30 + NAME_GAP + PILL_HEIGHT
const COPIED_MS = 1800

/** The empty room over the token's name, which is the first thing you see under the bar. */
export const IDENTITY_TOP_SLACK = NAME_GAP

/** The logo's diameter, so a loading page can leave the same room for it. */
export const IDENTITY_LOGO = LOGO

/** The bar is 44 high, 4 under the status bar: the same row as the avatar on every tab root. */
export function topBarHeight(insetTop: number): number {
  return insetTop + space.xs + size.buttonSmall
}

export function useTopBarHeight(): number {
  return topBarHeight(useSafeAreaInsets().top)
}

/** The red flags behind a verdict. At least one, or there would be no verdict to explain. */
function redFlagCount(report: RiskReport): number {
  return Math.max(1, report.signals.filter((s) => s.status === 'bad').length + (report.impersonates ? 1 : 0))
}

function shareText(report: RiskReport): string {
  const look = VERDICT[report.risk]
  // Never a reassuring "78 of 100" under a High risk verdict: then the red flags are the evidence.
  const evidence = scoreEvidence(report.risk, report.score) ?? redFlagText(redFlagCount(report))
  return [
    `Barkley checked ${report.name ?? 'a token'} (${report.symbol ?? '?'}): ${look.label}, ${evidence}.`,
    report.headline,
    `barkley://token/${report.address}`,
    'Powered by CoinGecko API',
  ].join('\n')
}

/** Sharing must never throw: dismissing the share sheet is not an error. */
async function share(report: RiskReport): Promise<void> {
  try {
    await Share.share({ message: shareText(report) })
  } catch {
    // Nothing to do — the user stays on the report.
  }
}

/** Keep this token in your favorites, or take it out again. */
function FavoriteButton({ report }: { report: RiskReport }) {
  const favorite = useWatchlist().some((item) => item.mint === report.address)
  const toggle = () =>
    favorite
      ? removeFromWatchlist(report.address)
      : addToWatchlist({
          addedAt: new Date().toISOString(),
          changed: false,
          imageUrl: report.imageUrl,
          lastRisk: report.risk,
          lastScore: report.score,
          mint: report.address,
          name: report.name,
          symbol: report.symbol,
        })
  return (
    <GlassButton
      icon={favorite ? 'starFill' : 'star'}
      label={favorite ? 'In favorites, tap to remove' : 'Add to favorites'}
      onPress={toggle}
      surface
    />
  )
}

/**
 * Pinned over the page on the same paper, so nothing shows through underneath. Back on the left,
 * the token's two actions on the right; the star and share only once there is a token to act on.
 */
export function ReportTopBar({ report }: { report: RiskReport | null }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.barRow}>
        <GlassButton icon="back" label="Back" onPress={() => router.back()} surface />
        {report ? (
          <View style={styles.actions}>
            <FavoriteButton report={report} />
            <GlassButton icon="share" label="Share this check" onPress={() => void share(report)} surface />
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** The address, short, in a pill you tap to copy the whole thing: that is how you check it is the right token. */
function AddressPill({ address }: { address: string }) {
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
      // No clipboard: the short address stays on screen to read off.
    }
  }

  return (
    <Tap
      accessibilityLabel={copied ? 'Address copied' : 'Copy the token address'}
      background={color.surface}
      onPress={() => void copy()}
      pressedBackground={color.surfacePressed}
      style={styles.pill}
    >
      <AppText variant="address">{copied ? 'Copied' : shortAddress(address)}</AppText>
      <Icon color={color.muted} name="copy" size={PILL_ICON} />
    </Tap>
  )
}

/** Logo, name with its symbol, the address to copy, and on the right how big the token is. */
export function TokenIdentity({ report }: { report: RiskReport }) {
  const ticker = tickerIfDifferent(report.name, report.symbol)
  // The price of a memecoin ("$0.000006961") says nothing at a glance; its size does. No daily change in
  // green or red either: it would argue with the verdict.
  const cap = marketCapText(report.market.marketCapUsd)

  return (
    <View style={styles.identity}>
      <TokenAvatar size={LOGO} symbol={report.symbol ?? undefined} uri={report.imageUrl ?? undefined} />
      <View style={styles.words}>
        <View style={styles.nameLine}>
          <AppText numberOfLines={1} style={styles.name} variant="tokenName">
            {report.name ?? 'Unknown token'}
          </AppText>
          {ticker ? (
            <AppText color={color.muted} numberOfLines={1} variant="rowTitle">
              {ticker}
            </AppText>
          ) : null}
        </View>
        <AddressPill address={report.address} />
      </View>
      {cap ? (
        <View style={styles.cap}>
          <AppText variant="score">{cap}</AppText>
          <AppText color={color.muted} variant="note">
            Market cap
          </AppText>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.sm },
  bar: { backgroundColor: color.paper, paddingHorizontal: space.page },
  barRow: {
    alignItems: 'center',
    flexDirection: 'row',
    height: size.buttonSmall,
    justifyContent: 'space-between',
    marginTop: space.xs,
  },
  cap: { alignItems: 'flex-end', height: COLUMN, justifyContent: 'space-between' },
  identity: { alignItems: 'flex-end', flexDirection: 'row', gap: LOGO_GAP },
  name: { flexShrink: 1 },
  nameLine: { alignItems: 'baseline', flexDirection: 'row', gap: space.sm },
  pill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: PILL_RADIUS,
    flexDirection: 'row',
    gap: space.sm,
    height: PILL_HEIGHT,
    paddingHorizontal: space.md,
  },
  words: { flex: 1, gap: NAME_GAP, minWidth: 0 },
})
