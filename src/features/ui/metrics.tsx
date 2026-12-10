// Three numbers side by side on the stage: liquidity, holders, 24 hours.
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui/primitives'
import { useOnDark } from '@/features/ui/stage'
import { color, space } from '@/features/ui/theme'

/** The label steps back without a second grey: same colour, less weight of light. */
const LABEL_OPACITY = 0.75
/** Measured from the reference: 2 between label and number, below the 4 grid. */
const TIGHT = 2

export type Metric = { label: string; value: ReactNode }

export function Metrics({ items, tint }: { items: Metric[]; tint?: string }) {
  const stageIsDark = useOnDark()
  const text = tint ?? (stageIsDark ? color.white : color.ink)

  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.label} style={styles.cell}>
          <AppText color={text} numberOfLines={1} style={styles.label} variant="chip">
            {item.label}
          </AppText>
          {typeof item.value === 'string' || typeof item.value === 'number' ? (
            <AppText color={text} numberOfLines={1} style={styles.value} variant="metric">
              {item.value}
            </AppText>
          ) : (
            <View style={styles.row}>{item.value}</View>
          )}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  cell: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row', gap: space.md },
  label: { opacity: LABEL_OPACITY },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.xs, marginTop: TIGHT },
  value: { fontVariant: ['tabular-nums'], marginTop: TIGHT },
})
