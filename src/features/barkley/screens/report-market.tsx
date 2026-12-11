// Price and market: the price, in words what it did, the line, and only the two numbers no check already says.
// Money in the pool, age and the biggest holders are reasons and live in Why (token_market.py, step 6).
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ChartRange, RiskReport } from '@/features/barkley/data-access/barkley-api'
import { CHART_RANGES } from '@/features/barkley/data-access/barkley-api'
import { useHolders, useTokenChart } from '@/features/barkley/data-access/use-barkley-queries'
import { CHART_INSET, PriceChart } from '@/features/barkley/screens/report-chart'
import { formatPrice, formatUsdCompact } from '@/features/barkley/ui/risk-style'
import { formatCount } from '@/features/barkley/util/format'
import {
  changeOverPoints,
  pointTimeText,
  priceMoveText,
  RANGE_LABEL,
  rangesWithData,
} from '@/features/barkley/util/report-view'
import { AppText, KeyValueRow, KeyValueRows, Segmented } from '@/features/ui'
import { boxedTextInset, inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space } from '@/features/ui/theme'

/** Measured from the design: the no-pool box, and the range switch that is lower than the usual one. */
const BOX_HEIGHT = 64
const BOX_RADIUS = 18
const RANGE_TRACK = 40

const HEAD = inkInset('head')
const PRICE = inkInset('price')
const WORDS = inkInset('caption')
/** A key-value row is 48 high with its text centred, so its line sits this far inside the row. */
const KV = boxedTextInset('body', size.kvRow)

/** The empty room over the head. */
export const MARKET_HEAD_SLACK = HEAD.above

/** The two numbers no check already says. A number nobody reports gets no row: a dash is not an answer. */
function MarketRows({ report, traded }: { report: RiskReport; traded: number | null }) {
  const holders = useHolders(report.address)
  const count = holders.data?.count ?? report.market.holdersCount
  if (traded === null && count === null) return null
  return (
    <View style={{ marginTop: visibleGap(space.md, 0, KV.above) }}>
      <KeyValueRows>
        {traded === null ? null : <KeyValueRow label="Traded today" value={formatUsdCompact(traded)} />}
        {count === null ? null : <KeyValueRow label="Holders" value={formatCount(count)} />}
      </KeyValueRows>
    </View>
  )
}

/**
 * True while what the page opens with is still on its way: the first chart range and the holders.
 * The page stays one skeleton until then, so nothing pops in under the reader's eyes.
 */
export function useMarketLoading(report: RiskReport | undefined): boolean {
  const pool = report?.market.topPoolAddress ?? null
  const first = report ? rangesWithData(CHART_RANGES, report.market.tradingSince)[0] : undefined
  const chart = useTokenChart(report?.address ?? '', pool, first)
  const holders = useHolders(report?.address ?? null)
  return chart.isLoading || holders.isLoading
}

/** Whether the block ends on a key-value row decides how much empty room it leaves under itself. */
function useMarketFoot(report: RiskReport, traded: number | null): number {
  const holders = useHolders(report.address)
  const count = holders.data?.count ?? report.market.holdersCount
  return traded === null && count === null ? 0 : KV.below
}

/** No pool means no price and no chart. Saying so is the honest answer, not an empty grey box. */
function NoPool({ report }: { report: RiskReport }) {
  return (
    <>
      <View style={[styles.box, { marginTop: visibleGap(space.md, HEAD.below, 0) }]}>
        <AppText variant="boxTitle">No trading pool yet</AppText>
        <AppText color={color.muted} variant="note">
          So there is no price and no chart.
        </AppText>
      </View>
      <MarketRows report={report} traded={null} />
    </>
  )
}

function Price({ pool, report }: { pool: string; report: RiskReport }) {
  const ranges = rangesWithData(CHART_RANGES, report.market.tradingSince)
  const [at, setAt] = useState(0)
  const range: ChartRange = ranges[Math.min(at, ranges.length - 1)]
  const chart = useTokenChart(report.address, pool, range)
  const points = chart.data ?? []
  const [finger, setFinger] = useState<number | null>(null)
  const point = finger === null ? null : points[finger]

  // The words describe the line that is on screen; for the shortest range the report's own number serves
  // until the points arrive.
  const change = changeOverPoints(points) ?? (range === '24h' ? report.market.priceChange24hPct : null)
  const words = point ? pointTimeText(point.t) : priceMoveText(change, range)

  return (
    <>
      <AppText numberOfLines={1} style={{ marginTop: visibleGap(space.md, HEAD.below, PRICE.above) }} variant="price">
        {formatPrice(point ? point.c : report.market.priceUsd)}
      </AppText>
      {words ? (
        <AppText
          color={color.muted}
          style={{ marginTop: visibleGap(space.md, PRICE.below, WORDS.above) }}
          variant="caption"
        >
          {words}
        </AppText>
      ) : null}
      {!chart.isPending && points.length < 2 ? (
        // No history for this range is a fact, not a picture.
        <AppText color={color.muted} style={styles.empty} variant="caption">
          No price history for this range yet.
        </AppText>
      ) : (
        <View style={{ marginTop: visibleGap(space.md, WORDS.below, CHART_INSET) }}>
          <PriceChart loading={chart.isPending} onScrub={setFinger} points={points} scrubbed={point ? finger : null} />
        </View>
      )}
      {ranges.length > 1 ? (
        <View style={styles.ranges}>
          <Segmented
            height={RANGE_TRACK}
            index={ranges.indexOf(range)}
            items={ranges.map((item) => ({ label: RANGE_LABEL[item] }))}
            label="Chart range"
            onChange={setAt}
          />
        </View>
      ) : null}
      <MarketRows report={report} traded={report.market.volume24hUsd} />
    </>
  )
}

export function MarketBlock({ report }: { report: RiskReport }) {
  const pool = report.market.topPoolAddress
  // The block pulls its own last line of empty room off, so the page below it simply keeps its 32.
  const foot = useMarketFoot(report, pool ? report.market.volume24hUsd : null)

  return (
    <View style={{ marginBottom: -foot }}>
      <AppText variant="head">Price and market</AppText>
      {pool ? <Price pool={pool} report={report} /> : <NoPool report={report} />}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: color.surface,
    borderRadius: BOX_RADIUS,
    gap: 2,
    height: BOX_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  empty: { marginTop: space.md },
  ranges: { marginTop: space.md },
})
