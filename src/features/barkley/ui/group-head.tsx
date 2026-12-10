// The line above a group of tokens: a coloured dot for the level, its name, and how many on the right.
// The dot carries the verdict colour so no row below it needs a pill of its own.
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'

/** Measured from the design. */
const DOT = 10

export function GroupHead({ count, dot, label }: { count: number; dot: string; label: string }) {
  return (
    <View style={styles.head}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <AppText style={styles.label} variant="label">
        {label}
      </AppText>
      <AppText color={color.muted} variant="caption">
        {count}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  dot: { borderRadius: radius.full, height: DOT, width: DOT },
  head: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  label: { flex: 1 },
})
