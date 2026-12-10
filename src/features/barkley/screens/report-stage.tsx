// The top of the report: who the token is and the verdict, Barkley's line in a bubble. The numbers live in the sheet
// below (DESIGN-PRINCIPLES 2: nothing twice). Star and share sit top right, as on any object page.
import { useRouter } from 'expo-router'
import { Share, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { addToWatchlist, removeFromWatchlist, useWatchlist } from '@/features/barkley/data-access/local-store'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { ageText, redFlagText, scoreEvidence, tickerIfDifferent } from '@/features/barkley/util/format'
import { AppText, GlassButton, Icon, SpeechBubble, Stage, TokenAvatar } from '@/features/ui'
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
function FavoriteButton({ report, onDark }: { report: RiskReport; onDark: boolean }) {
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
      onDark={onDark}
      onPress={toggle}
    />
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
      right={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <FavoriteButton onDark={look.onDark} report={report} />
          <GlassButton icon="share" label="Share verdict" onPress={() => void share(report)} />
        </View>
      }
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: space.md, marginTop: space.md }}>
        <TokenAvatar size={40} symbol={report.symbol ?? undefined} uri={report.imageUrl ?? undefined} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText color={fg} numberOfLines={1} variant="name">
            {report.name ?? 'Unknown token'}
            {ticker ? <AppText color={fg} style={{ opacity: 0.75 }} variant="label">{`  ${ticker}`}</AppText> : null}
          </AppText>
          <View style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <AppText color={fg} style={[typeScale.mono, { opacity: 0.82 }]}>
              {shortAddress(report.address)}
            </AppText>
            <AppText color={fg} style={{ opacity: 0.82 }} variant="caption">
              {age ?? listed}
            </AppText>
          </View>
        </View>
      </View>

      {/* Verdict and its evidence on the left; the right side belongs to Barkley on the sheet's edge. */}
      <View
        style={{ alignItems: 'baseline', flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.page }}
      >
        <View style={{ alignItems: 'center', alignSelf: 'center', flexDirection: 'row', gap: space.sm }}>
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

      <View style={{ marginTop: space.lg, maxWidth: 196 }}>
        <SpeechBubble text={look.voice} />
      </View>
    </Stage>
  )
}
