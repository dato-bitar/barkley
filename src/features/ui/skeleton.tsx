// Loading is grey shapes in the form of the page, never a spinner.
import { useEffect } from 'react'
import { StyleSheet, View, type DimensionValue } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { color, motion, radius, size, space } from '@/features/ui/theme'

/** The pulse only breathes; it never flashes. */
const DIM = 0.55
/** Measured from the reference: a line of text is 14 or 16 high in the grey. */
const LINE = 14
const TITLE = 16

export function Skeleton({
  height = LINE,
  radius: corner = radius.md,
  width = '100%',
}: {
  height?: number
  radius?: number
  width?: DimensionValue
}) {
  const fade = useSharedValue(1)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (reduceMotion) {
      fade.set(1)
      return
    }
    fade.set(withRepeat(withTiming(DIM, { duration: motion.count, easing: Easing.inOut(Easing.quad) }), -1, true))
  }, [fade, reduceMotion])

  const pulse = useAnimatedStyle(() => ({ opacity: fade.get() }))

  return <Animated.View style={[styles.block, { borderRadius: corner, height, width }, pulse]} />
}

/** A row's shape: the 40 circle, a title and a subtitle. */
export function SkeletonRow() {
  return (
    <View style={styles.row}>
      <Skeleton height={size.rowIcon} radius={radius.full} width={size.rowIcon} />
      <View style={styles.text}>
        <Skeleton height={TITLE} width="58%" />
        <Skeleton height={LINE} width="38%" />
      </View>
    </View>
  )
}

export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, at) => (
        <SkeletonRow key={at} />
      ))}
    </View>
  )
}

/** A section's shape: the head line, then rows. */
export function SkeletonSection({ rows = 3 }: { rows?: number }) {
  return (
    <View style={styles.section}>
      <Skeleton height={LINE} width="32%" />
      <SkeletonRows count={rows} />
    </View>
  )
}

const styles = StyleSheet.create({
  block: { backgroundColor: color.surface },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: size.row },
  section: { gap: space.md },
  text: { flex: 1, gap: space.sm },
})
