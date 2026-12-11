// Every tappable thing goes through here: 48 hit area, 120 ms press to 96 %, 260 ms spring back, still with reduce motion,
// and the click you feel when the tap lands.
import type { ReactNode } from 'react'
import { useCallback, useState } from 'react'
import { Pressable, type AccessibilityRole, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { haptic } from '@/features/ui/haptics'
import { motion, pressedScale, size } from '@/features/ui/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** Spring that settles without a visible bounce. */
const SPRING_DAMPING = 0.72

export function Tap({
  accessibilityHint,
  accessibilityLabel,
  accessibilityRole = 'button',
  background,
  busy,
  children,
  disabled,
  onLongPress,
  onPress,
  pressedBackground,
  selected,
  style,
}: {
  accessibilityHint?: string
  accessibilityLabel?: string
  accessibilityRole?: AccessibilityRole
  /** Tap paints the background itself so it can cross-fade to pressedBackground. */
  background?: string
  busy?: boolean
  children: ReactNode
  disabled?: boolean
  onLongPress?: () => void
  onPress?: () => void
  pressedBackground?: string
  selected?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const press = useSharedValue(0)
  const reduceMotion = useReducedMotion()
  const [box, setBox] = useState<{ height: number; width: number }>({ height: size.tap, width: size.tap })

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout
    setBox((previous) => (previous.height === height && previous.width === width ? previous : { height, width }))
  }, [])

  const animated = useAnimatedStyle(() => {
    const scale = reduceMotion ? 1 : 1 + (pressedScale - 1) * press.get()
    if (background === undefined || pressedBackground === undefined) {
      return { transform: [{ scale }] }
    }
    return {
      backgroundColor: interpolateColor(press.get(), [0, 1], [background, pressedBackground]),
      transform: [{ scale }],
    }
  })

  const onPressIn = useCallback(() => {
    press.set(withTiming(1, { duration: motion.press }))
  }, [press])

  const onPressOut = useCallback(() => {
    press.set(withSpring(0, { dampingRatio: SPRING_DAMPING, duration: motion.release }))
  }, [press])

  // Felt on release, not on touch down: a finger that starts a scroll on a row must not click.
  const tap = useCallback(() => {
    haptic.press()
    onPress?.()
  }, [onPress])
  const longPress = useCallback(() => {
    haptic.longPress()
    onLongPress?.()
  }, [onLongPress])

  const grow = Math.max(0, (size.tap - box.width) / 2)
  const tall = Math.max(0, (size.tap - box.height) / 2)

  return (
    <AnimatedPressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ busy, disabled, selected }}
      disabled={disabled}
      hitSlop={{ bottom: tall, left: grow, right: grow, top: tall }}
      onLayout={onLayout}
      onLongPress={onLongPress ? longPress : undefined}
      onPress={onPress ? tap : undefined}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[background === undefined ? null : { backgroundColor: background }, style, animated]}
    >
      {children}
    </AnimatedPressable>
  )
}
