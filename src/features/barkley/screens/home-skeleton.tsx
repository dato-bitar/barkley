// The start page's blocks in grey, in their own sizes: the wallet line and bar, then the two columns.
import { StyleSheet, View } from 'react-native'

import { COLUMN_ROWS } from '@/features/barkley/util/home-view'
import { Skeleton } from '@/features/ui'
import { radius, space, type } from '@/features/ui/theme'

/** Measured from the blocks: a column row is 48 high with a 28 logo, the wallet bar is 10. */
const ROW = 48
const AVATAR = 28
const BAR = 10

function ColumnSkeleton() {
  return (
    <View style={styles.column}>
      <Skeleton height={type.label.lineHeight} width="60%" />
      <View>
        {Array.from({ length: COLUMN_ROWS }, (_, at) => (
          <View key={at} style={styles.row}>
            <Skeleton height={AVATAR} radius={radius.full} width={AVATAR} />
            <Skeleton height={type.rowTitle.lineHeight} width="55%" />
          </View>
        ))}
      </View>
    </View>
  )
}

export function HomeSkeleton() {
  return (
    <View accessibilityLabel="Loading" accessible style={styles.blocks}>
      <View style={styles.wallet}>
        <Skeleton height={type.big.lineHeight} width="72%" />
        <Skeleton height={BAR} radius={radius.full} />
      </View>
      <View style={styles.columns}>
        <ColumnSkeleton />
        <ColumnSkeleton />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  blocks: { gap: space.section },
  column: { flex: 1, gap: space.sm, minWidth: 0 },
  columns: { flexDirection: 'row', gap: space.page },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.sm, height: ROW },
  wallet: { gap: space.md },
})
