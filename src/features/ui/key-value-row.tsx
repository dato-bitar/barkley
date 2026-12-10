// A number with its name: label grey on the left, value on the right, digits in one width.
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui/primitives'
import { Rows } from '@/features/ui/row'
import { color, size, space } from '@/features/ui/theme'

export function KeyValueRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText color={color.muted} numberOfLines={1} variant="body">
        {label}
      </AppText>
      <View style={styles.value}>
        {typeof value === 'string' || typeof value === 'number' ? (
          <AppText color={color.ink} numberOfLines={1} style={styles.digits} variant="rowTitle">
            {value}
          </AppText>
        ) : (
          value
        )}
      </View>
    </View>
  )
}

/** Key-value rows share the row divider logic, but their line runs the full width. */
export function KeyValueRows({ children }: { children: ReactNode }) {
  return <Rows dividerInset={0}>{children}</Rows>
}

const styles = StyleSheet.create({
  digits: { fontVariant: ['tabular-nums'] },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    justifyContent: 'space-between',
    minHeight: size.kvRow,
  },
  value: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
})
