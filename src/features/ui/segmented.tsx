// Switch between three views: a grey track, a white thumb that slides.
import { useEffect, useState } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'

import { AppText } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, motion, radius, size, space } from '@/features/ui/theme'

/** Measured from the reference: the count circle is 18, the gap to the word 6. */
const COUNT = 18
const GAP = 6

export type SegmentedItem = { count?: number; label: string }

export function Segmented({
  height = size.segmented,
  index,
  items,
  label,
  onChange,
}: {
  /** 44 by default; the chart's ranges sit in a 40 track, where they carry no counts. */
  height?: number
  index: number
  items: SegmentedItem[]
  /** Spoken name of the whole switch, e.g. "Risk level". */
  label: string
  onChange: (next: number) => void
}) {
  const [track, setTrack] = useState(0)
  const reduceMotion = useReducedMotion()
  const slot = items.length > 0 ? Math.max(0, track - space.xs * 2) / items.length : 0
  const offset = useSharedValue(0)

  useEffect(() => {
    const target = slot * index
    offset.set(reduceMotion ? target : withTiming(target, { duration: motion.change }))
  }, [index, offset, reduceMotion, slot])

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }))

  const onLayout = (event: LayoutChangeEvent) => setTrack(event.nativeEvent.layout.width)

  return (
    <View accessibilityLabel={label} accessibilityRole="tablist" onLayout={onLayout} style={[styles.track, { height }]}>
      {slot > 0 ? <Animated.View style={[styles.thumb, { width: slot }, thumb]} /> : null}
      {items.map((item, at) => {
        const on = at === index
        return (
          <Tap
            accessibilityLabel={item.count === undefined ? item.label : `${item.label}, ${item.count}`}
            accessibilityRole="tab"
            key={item.label}
            onPress={() => onChange(at)}
            selected={on}
            style={styles.slot}
          >
            <AppText color={on ? color.ink : color.muted} numberOfLines={1} variant="label">
              {item.label}
            </AppText>
            {item.count === undefined ? null : (
              <View style={styles.count}>
                <AppText color={color.white} variant="tab">
                  {item.count}
                </AppText>
              </View>
            )}
          </Tap>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  count: {
    alignItems: 'center',
    backgroundColor: color.ink,
    borderRadius: radius.full,
    height: COUNT,
    justifyContent: 'center',
    minWidth: COUNT,
    paddingHorizontal: space.xs,
  },
  slot: {
    alignItems: 'center',
    borderRadius: radius.full,
    flex: 1,
    flexDirection: 'row',
    gap: GAP,
    justifyContent: 'center',
  },
  thumb: {
    backgroundColor: color.white,
    borderRadius: radius.full,
    bottom: space.xs,
    left: space.xs,
    position: 'absolute',
    top: space.xs,
  },
  track: {
    backgroundColor: color.surface,
    borderRadius: radius.full,
    flexDirection: 'row',
    padding: space.xs,
  },
})
