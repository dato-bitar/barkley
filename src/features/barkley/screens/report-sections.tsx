// The sheet of the report: reasons first, then evidence (FRONTEND-PLAN §4.5 and §10).
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import type { ChartRange, RiskReport, Signal } from '@/features/barkley/data-access/barkley-api'
import { useHolders, useTokenChart, useTrades } from '@/features/barkley/data-access/use-barkley-queries'
import { formatPrice, formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { formatCount, timeAgo } from '@/features/barkley/util/format'
import { topHoldersShare } from '@/features/barkley/util/holders'
import { safeHttpsUrl, urlHostname } from '@/features/barkley/util/safe-url'
import {
  AppText,
  Button,
  Chevron,
  DataBar,
  Icon,
  IconCircle,
  KeyValueRow,
  KeyValueRows,
  Legend,
  Row,
  Rows,
  SectionHead,
  Segmented,
  Skeleton,
  type IconCircleVariant,
} from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, radius, space } from '@/features/ui/theme'

// Keyed by string, not by `Signal['status']`: a status a later server version adds must not crash the sheet.
/** Keeps the line's stroke inside the chart at the highest and lowest price. */
const INSET = 3
const ORDER: Record<string, number> = { bad: 0, warn: 1, good: 2, unknown: 3 }
/** A status we do not know sorts after everything we do. */
const ORDER_LAST = 9
const LOOK: Record<string, { icon: IconName; variant: IconCircleVariant }> = {
  bad: { icon: 'close', variant: 'bad' },
  warn: { icon: 'mid', variant: 'warn' },
  good: { icon: 'check', variant: 'good' },
  unknown: { icon: 'unknown', variant: 'neutral' },
}
const UNKNOWN_LOOK: { icon: IconName; variant: IconCircleVariant } = { icon: 'unknown', variant: 'neutral' }

function signalOrder(status: string): number {
  return ORDER[status] ?? ORDER_LAST
}

function signalLook(status: string): { icon: IconName; variant: IconCircleVariant } {
  return LOOK[status] ?? UNKNOWN_LOOK
}

/** Opening a link must never throw: a phone with nothing to open it with is not an error screen. */
async function openLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url)
  } catch {
    // Nothing to do — the user stays on the report.
  }
}

function SignalRow({ signal }: { signal: Signal }) {
  const look = signalLook(signal.status)
  return (
    <Row
      leading={<IconCircle icon={look.icon} variant={look.variant} />}
      subtitle={signal.detail}
      title={signal.label}
      trailing={signal.value ? <AppText variant="rowTitle">{signal.value}</AppText> : undefined}
      trailingLabel={signal.value ?? undefined}
    />
  )
}

export function WhySection({ report }: { report: RiskReport }) {
  const router = useRouter()
  const [all, setAll] = useState(false)
  const sorted = [...report.signals].sort((a, b) => signalOrder(a.status) - signalOrder(b.status))
  const top = sorted.filter((s) => s.status === 'bad' || s.status === 'warn').slice(0, report.impersonates ? 3 : 4)
  const shown = all ? sorted : top.length > 0 ? top : sorted.slice(0, 3)
  const copy = report.impersonates
  return (
    <View style={{ gap: space.md }}>
      <SectionHead label="Why" />
      <Rows>
        {copy ? (
          <Row
            leading={<IconCircle icon="close" variant="bad" />}
            onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: copy.address } })}
            subtitle="Same name, different address. Open the real one"
            title={`Not the real ${copy.symbol ?? copy.name ?? 'token'}`}
            trailing={<Chevron />}
          />
        ) : null}
        {shown.map((signal) => (
          <SignalRow key={signal.id} signal={signal} />
        ))}
      </Rows>
      <Button
        label={all ? 'Show fewer' : `See all ${report.signals.length} checks`}
        onPress={() => setAll(!all)}
        variant="text"
      />
    </View>
  )
}

export function OwnersSection({ report }: { report: RiskReport }) {
  const holders = useHolders(report.address)
  // Holder percentages can all be missing; the signal ("41%") is the fallback. A 0 % from no data would lie.
  const fromHolders = holders.data ? topHoldersShare(holders.data.top) : null
  const fromSignal = Number.parseFloat(report.signals.find((s) => s.id === 'top_holders')?.value ?? '')
  const top10 = fromHolders ?? (Number.isFinite(fromSignal) ? fromSignal : null)
  const count = holders.data?.count ?? report.market.holdersCount
  if (top10 === null) return null
  const share = Math.min(100, Math.max(0, top10))
  return (
    <View style={{ gap: space.md }}>
      <SectionHead label="Who owns it" note={count !== null ? `${formatCount(count)} holders` : undefined} />
      <DataBar
        height={12}
        segments={[
          { color: color.ink, key: 'top', value: share },
          { color: color.surface, key: 'rest', value: 100 - share },
        ]}
      />
      <Legend
        items={[
          { label: 'top 10 wallets', value: `${share.toFixed(0)}%` },
          { label: 'everyone else', value: `${(100 - share).toFixed(0)}%` },
        ]}
      />
    </View>
  )
}

function Chart({ mint, pool }: { mint: string; pool: string | null }) {
  const ranges: ChartRange[] = ['24h', '7d', '30d']
  const [index, setIndex] = useState(0)
  const [width, setWidth] = useState(0)
  const chart = useTokenChart(mint, pool, ranges[index])
  const points = chart.data ?? []
  const height = 136
  let d = ''
  if (points.length > 1 && width > 0) {
    const min = Math.min(...points.map((p) => p.c))
    const max = Math.max(...points.map((p) => p.c))
    const span = max - min || 1
    d = points
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'}${((i / (points.length - 1)) * width).toFixed(1)} ${(height - INSET - ((p.c - min) / span) * (height - INSET * 2)).toFixed(1)}`,
      )
      .join(' ')
  }
  return (
    <View style={{ gap: space.md }}>
      <Segmented index={index} items={ranges.map((label) => ({ label }))} label="Chart range" onChange={setIndex} />
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width - space.lg * 2)}
        style={{
          backgroundColor: color.surface,
          borderRadius: radius.lg,
          height: 160,
          justifyContent: 'center',
          padding: space.lg,
        }}
      >
        {chart.isPending ? (
          <Skeleton height={height} radius={radius.md} />
        ) : d ? (
          <Svg height={height} width={width}>
            <Path d={d} fill="none" stroke={color.ink} strokeLinejoin="round" strokeWidth={2.5} />
          </Svg>
        ) : (
          <AppText color={color.muted} style={{ textAlign: 'center' }} variant="caption">
            No price history for this range yet.
          </AppText>
        )}
      </View>
    </View>
  )
}

export function MarketSection({ report }: { report: RiskReport }) {
  const m = report.market
  const buys = m.buys24h ?? 0
  const sells = m.sells24h ?? 0
  return (
    <View style={{ gap: space.md }}>
      <SectionHead label="Price and market" />
      <KeyValueRows>
        <KeyValueRow label="Price" value={formatPrice(m.priceUsd)} />
        <KeyValueRow label="In the trading pool" value={formatUsdCompact(m.liquidityUsd)} />
        <KeyValueRow label="Traded today" value={formatUsdCompact(m.volume24hUsd)} />
        <KeyValueRow label="Market cap" value={formatUsdCompact(m.marketCapUsd)} />
      </KeyValueRows>
      {buys + sells > 0 ? (
        <View style={{ gap: space.sm }}>
          <DataBar
            height={12}
            segments={[
              { color: color.ink, key: 'buys', value: buys },
              { color: color.surface, key: 'sells', value: sells },
            ]}
          />
          <Legend
            items={[
              { label: 'buys today', value: formatCount(buys) },
              { label: 'sells today', value: formatCount(sells) },
            ]}
          />
        </View>
      ) : null}
      <Chart mint={report.address} pool={m.topPoolAddress} />
    </View>
  )
}

export function TradesSection({ report }: { report: RiskReport }) {
  const trades = useTrades(report.address, report.market.topPoolAddress)
  const list = (trades.data ?? []).slice(0, 6)
  if (list.length === 0) return null
  return (
    <View style={{ gap: space.md }}>
      <SectionHead label="Recent trades" />
      <Rows>
        {list.map((t) => (
          <Row
            key={t.txHash}
            leading={<IconCircle icon={t.kind === 'buy' ? 'arrowUp' : 'arrowDown'} variant="neutral" />}
            subtitle={`${shortAddress(t.wallet)}, ${timeAgo(new Date(t.t * 1000).toISOString())}`}
            title={t.kind === 'buy' ? 'Buy' : 'Sell'}
            trailing={<AppText variant="rowTitle">{formatUsdCompact(t.amountUsd)}</AppText>}
          />
        ))}
      </Rows>
    </View>
  )
}

export function LinksSection({ report }: { report: RiskReport }) {
  // Website, X and Telegram come from the token's own metadata: whoever minted it chose them.
  // Only plain https links are shown, and the row says which host it opens.
  const links = [
    { label: 'Website', url: safeHttpsUrl(report.links.website) },
    { label: 'X', url: safeHttpsUrl(report.links.twitter) },
    { label: 'Telegram', url: safeHttpsUrl(report.links.telegram) },
    { label: 'GeckoTerminal', url: safeHttpsUrl(report.sources.geckoterminal) },
    { label: 'CoinGecko', url: safeHttpsUrl(report.sources.coingecko) },
    { label: 'Open in Jupiter', url: safeHttpsUrl(`https://jup.ag/swap/SOL-${report.address}`) },
  ].filter((item): item is { label: string; url: string } => item.url !== null)
  if (links.length === 0) return null
  return (
    <View style={{ gap: space.md }}>
      <SectionHead label="Links" />
      <Rows>
        {links.map((link) => (
          <Row
            key={link.label}
            leading={<IconCircle icon="globe" variant="neutral" />}
            onPress={() => void openLink(link.url)}
            subtitle={urlHostname(link.url) ?? undefined}
            title={link.label}
            trailing={<Icon color={color.muted} name="external" size={18} />}
          />
        ))}
      </Rows>
    </View>
  )
}
