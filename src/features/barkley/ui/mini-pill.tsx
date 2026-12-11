// The verdict as a small mark at the end of a slim row. The start page's columns and the radar wear the
// same one, so a level looks the same wherever it is shown; the full pill (VerdictPill) carries its sign too.
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'
import { type VerdictLevel, verdictLook } from '@/features/ui/verdict-pill'

/** Short enough to sit in a column half the screen wide. */
const SHORT: Record<VerdictLevel, string> = { high: 'High', low: 'Low', medium: 'Med', unknown: 'No data' }
const MIN_WIDTH = 44

export function MiniPill({ level }: { level: VerdictLevel }) {
  const look = verdictLook(level)

  return (
    <View style={[styles.pill, { backgroundColor: look.stage }]}>
      <AppText color={look.ink} variant="chip">
        {SHORT[level]}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    backgroundColor: color.surface,
    borderRadius: radius.full,
    minWidth: MIN_WIDTH,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
})
