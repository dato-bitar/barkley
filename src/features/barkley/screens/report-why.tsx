// Why Barkley says what he says: the copycat trap first, then the checks, worst first (token_why.py, step 5).
// A row shows the finding with its number, never the name of the check: the name says nothing, the number says all.
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { ImpersonatedToken, RiskReport, Signal } from '@/features/barkley/data-access/barkley-api'
import { signalFinding, sortedSignals } from '@/features/barkley/util/report-view'
import { AppText, Button, Chevron, Icon, IconCircle, Rows, Tap, type IconCircleVariant } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { boxedTextInset, inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space } from '@/features/ui/theme'

/** Measured from the design: the warning row, and the two heights a check row can have. */
const WARN_HEIGHT = 72
const WARN_RADIUS = 24
const WARN_CIRCLE = 40
const WARN_GAP = 10
const ROW = 56
const ROW_TALL = 70
/** Four checks are visible before the page offers the rest. */
const VISIBLE = 4

const HEAD = inkInset('head')
const BUTTON = boxedTextInset('button', size.tap)
/** The icon circle is the highest and lowest thing in a row, so it measures the row's visible edges. */
const rowSlack = (tall: boolean) => ((tall ? ROW_TALL : ROW) - size.rowIcon) / 2

const LOOK: Record<string, { icon: IconName; variant: IconCircleVariant }> = {
  bad: { icon: 'close', variant: 'bad' },
  good: { icon: 'check', variant: 'good' },
  unknown: { icon: 'unknown', variant: 'neutral' },
  warn: { icon: 'mid', variant: 'warn' },
}
const UNKNOWN_LOOK = LOOK.unknown

/** One check: the circle that says how bad it is, the finding, and what it means for you. */
function CheckRow({ signal }: { signal: Signal }) {
  const look = LOOK[signal.status] ?? UNKNOWN_LOOK
  const { finding, meaning } = signalFinding(signal)

  return (
    <View style={[styles.row, meaning ? styles.rowTall : null]}>
      <IconCircle icon={look.icon} variant={look.variant} />
      <View style={styles.rowText}>
        <AppText variant="rowTitle">{finding}</AppText>
        {meaning ? (
          <AppText color={color.muted} variant="caption">
            {meaning}
          </AppText>
        ) : null}
      </View>
    </View>
  )
}

/** The most dangerous trap there is, so it stands above every other reason. */
export function CopycatRow({ real }: { real: ImpersonatedToken }) {
  const router = useRouter()
  const name = real.symbol ?? real.name ?? 'token'

  return (
    <Tap
      accessibilityHint="Opens the real token"
      accessibilityLabel={`Not the real ${name}. Tap to open the real one`}
      background={color.highSoft}
      onPress={() => router.push({ params: { mint: real.address }, pathname: '/token/[mint]' })}
      style={styles.warn}
    >
      <View style={styles.warnCircle}>
        <Icon color={color.high} name="mid" size={20} />
      </View>
      <View style={styles.warnText}>
        <AppText variant="boxTitle">{`Not the real ${name}`}</AppText>
        <AppText color={color.muted} variant="note">
          Tap to open the real one
        </AppText>
      </View>
      <Chevron />
    </Tap>
  )
}

export function WhyBlock({ report }: { report: RiskReport }) {
  const [all, setAll] = useState(false)
  const sorted = sortedSignals(report.signals)
  const shown = all ? sorted : sorted.slice(0, VISIBLE)
  const more = sorted.length > VISIBLE
  const firstTall = shown.length > 0 && signalFinding(shown[0]).meaning !== null
  const lastTall = shown.length > 0 && signalFinding(shown[shown.length - 1]).meaning !== null
  // The block pulls the empty room under its last line off itself, so the page below it simply keeps its 32.
  const foot = more ? BUTTON.below : rowSlack(lastTall)

  return (
    // Inside the block every gap is 12 of what you see: head to rows, rows to the button.
    <View style={{ marginBottom: -foot }}>
      <AppText variant="head">Why</AppText>
      <View style={{ marginTop: visibleGap(space.md, HEAD.below, rowSlack(firstTall)) }}>
        <Rows>
          {shown.map((signal) => (
            <CheckRow key={signal.id} signal={signal} />
          ))}
        </Rows>
      </View>
      {more ? (
        <View style={{ marginTop: visibleGap(space.md, rowSlack(lastTall), BUTTON.above) }}>
          <Button
            label={all ? 'Show fewer' : `See all ${report.signals.length} checks`}
            onPress={() => setAll(!all)}
            variant="text"
          />
        </View>
      ) : null}
    </View>
  )
}

/** The empty room over the word "Why". */
export const WHY_HEAD_SLACK = HEAD.above

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: ROW },
  rowTall: { minHeight: ROW_TALL },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  warn: {
    alignItems: 'center',
    borderRadius: WARN_RADIUS,
    flexDirection: 'row',
    gap: WARN_GAP,
    height: WARN_HEIGHT,
    paddingLeft: space.lg - 2,
    paddingRight: space.lg,
  },
  warnCircle: {
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: WARN_CIRCLE / 2,
    height: WARN_CIRCLE,
    justifyContent: 'center',
    width: WARN_CIRCLE,
  },
  warnText: { flex: 1, gap: 2, minWidth: 0 },
})
