// A bar that shows how much of what, with a legend that says it in words and numbers.
import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { color, radius, space } from '@/features/ui/theme'

const ICON = 14
/** Measured from the reference: 3 between the segments, bars are 10 or 12 high. */
const GAP = 3

export type DataBarSegment = { color: string; key: string; value: number }

export function DataBar({ height = 10, segments }: { height?: 10 | 12; segments: DataBarSegment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)

  return (
    <View style={[styles.bar, { height }]}>
      {segments
        .filter((segment) => segment.value > 0)
        .map((segment) => (
          <View
            key={segment.key}
            style={{ backgroundColor: segment.color, borderRadius: radius.full, flex: total > 0 ? segment.value : 1 }}
          />
        ))}
    </View>
  )
}

export type LegendItem = { icon?: IconName; iconColor?: string; label: string; value: string }

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.label} style={styles.item}>
          {item.icon ? <Icon color={item.iconColor ?? color.ink} name={item.icon} size={ICON} /> : null}
          <AppText color={color.ink} variant="label">
            {item.value}
          </AppText>
          <AppText color={color.muted} variant="caption">
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: GAP },
  item: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
})
