// The top of the report: the verdict stage. Data first, Barkley comments in a bubble (FRONTEND-PLAN §10, Balance).
import { useRouter } from 'expo-router'
import { Share, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { ageText, formatCount, redFlagText, scoreEvidence, tickerIfDifferent } from '@/features/barkley/util/format'
import { AppText, Chip, GlassButton, Icon, Metrics, SpeechBubble, Stage, TokenAvatar } from '@/features/ui'
import { space, type as typeScale, VERDICT } from '@/features/ui/theme'

/** The red flags behind a verdict. At least one, or there would be no verdict to explain. */
function redFlagCount(report: RiskReport): number {
  return Math.max(1, report.signals.filter((s) => s.status === 'bad').length + (report.impersonates ? 1 : 0))
}

function shareText(report: RiskReport): string {
  const look = VERDICT[report.risk]
  // The same evidence the stage shows: never a reassuring "78 of 100" under a High risk verdict.
  const evidence = scoreEvidence(report.risk, report.score) ?? redFlagText(redFlagCount(report))
  return [
    `Barkley checked ${report.name ?? 'a token'} (${report.symbol ?? '?'}): ${look.label}, ${evidence}.`,
    report.headline,
    `barkley://token/${report.address}`,
    'Data by CoinGecko API',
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

function Change({ value, color }: { value: number | null; color: string }) {
  if (value === null)
    return (
      <AppText color={color} variant="metric">
        –
      </AppText>
    )
  const down = value < 0
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 2 }}>
      <Icon color={color} name={down ? 'arrowDown' : 'arrowUp'} size={14} />
      <AppText color={color} variant="metric">{`${Math.abs(value).toFixed(1)}%`}</AppText>
    </View>
  )
}

export function ReportStage({ report }: { report: RiskReport }) {
  const router = useRouter()
  const look = VERDICT[report.risk]
  // Every verdict names its own text colour (white on the red stage), so no screen writes one.
  const fg = look.ink
  const age = ageText(report.market.tradingSince)
  const listed = report.sources.coingecko ? 'Listed on CoinGecko' : 'Not on CoinGecko'
  const ticker = tickerIfDifferent(report.name, report.symbol)
  const evidence = scoreEvidence(report.risk, report.score)
  const redFlags = redFlagCount(report)

  return (
    <Stage
      background={look.stage}
      bottomPad={space.section + space.section + space.lg}
      left={<GlassButton icon="back" label="Back" onPress={() => router.back()} />}
      onDark={look.onDark}
      right={<GlassButton icon="share" label="Share verdict" onPress={() => void share(report)} />}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: space.md, marginTop: space.md }}>
        <TokenAvatar size={40} symbol={report.symbol ?? undefined} uri={report.imageUrl ?? undefined} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText color={fg} numberOfLines={1} variant="name">
            {report.name ?? 'Unknown token'}
            {ticker ? <AppText color={fg} style={{ opacity: 0.75 }} variant="label">{`  ${ticker}`}</AppText> : null}
          </AppText>
          <View style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip label="Solana" />
            <AppText color={fg} style={[typeScale.mono, { opacity: 0.82 }]}>
              {shortAddress(report.address)}
            </AppText>
            <AppText color={fg} style={{ opacity: 0.82 }} variant="caption">
              {age ?? listed}
            </AppText>
          </View>
        </View>
      </View>

      <View
        style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginTop: space.page }}
      >
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: space.sm }}>
          <Icon color={fg} name={look.icon} size={28} />
          <AppText color={fg} variant="verdict">
            {look.label}
          </AppText>
        </View>
        {evidence ? (
          <AppText color={fg} variant="score">
            {report.score}
            <AppText color={fg} variant="chip">
              {' of 100'}
            </AppText>
          </AppText>
        ) : (
          <AppText color={fg} variant="label">
            {redFlagText(redFlags)}
          </AppText>
        )}
      </View>

      <View style={{ marginTop: space.lg }}>
        <Metrics
          items={[
            { label: 'Liquidity', value: formatUsdCompact(report.market.liquidityUsd) },
            { label: 'Holders', value: formatCount(report.market.holdersCount) },
            { label: '24 hours', value: <Change color={fg} value={report.market.priceChange24hPct} /> },
          ]}
          tint={fg}
        />
      </View>

      <View style={{ marginTop: space.lg, maxWidth: 196 }}>
        <SpeechBubble text={look.voice} />
      </View>
    </Stage>
  )
}
