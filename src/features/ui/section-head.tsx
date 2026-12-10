// The line above a section: what it is on the left, how much of it on the right.
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, space } from '@/features/ui/theme'

export function SectionHead({
  action,
  label,
  note,
}: {
  /** A link on the right instead of a note. */
  action?: { label: string; onPress: () => void }
  label: string
  note?: string
}) {
  return (
    <View style={styles.head}>
      <AppText color={color.ink} variant="label">
        {label}
      </AppText>
      {action ? (
        <Tap accessibilityLabel={action.label} accessibilityRole="link" onPress={action.onPress} style={styles.link}>
          <AppText color={color.ink} variant="label">
            {action.label}
          </AppText>
        </Tap>
      ) : note ? (
        <AppText color={color.muted} numberOfLines={1} variant="caption">
          {note}
        </AppText>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { alignItems: 'baseline', flexDirection: 'row', gap: space.md, justifyContent: 'space-between' },
  link: { justifyContent: 'center' },
})
