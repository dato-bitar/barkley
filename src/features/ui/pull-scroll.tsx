// Pull to refresh the way apps feel: no spinner. The page follows the finger down with growing resistance,
// its parts drift apart like links on a spring (lower parts travel further), and on release everything
// springs back with a small bounce. A release past the line refreshes; the new data simply arrives.
import { createContext, type ReactNode, useContext } from 'react'
import { type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  scrollTo,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { haptic } from '@/features/ui/haptics'

/** How far the page can stretch at most; the finger may go further, the page slows towards this. */
const STRETCH = 140
/** A release past this refreshes. */
const TRIGGER = 72
/** Each part further down travels this much more of the pull, so gaps open between card and sections. */
const SPREAD = 0.09
/** Back with one soft bounce: elastic, not wobbly. */
const BOUNCE = { dampingRatio: 0.55, duration: 650 } as const
const SETTLE = { dampingRatio: 1, duration: 360 } as const

/** Rubber band: the first centimetres follow almost one to one, then it stiffens and never passes STRETCH. */
function stretch(finger: number): number {
  'worklet'
  return STRETCH * (1 - Math.exp(-finger / STRETCH))
}

/** The finger travel that gives this stretch, so a new grab picks the page up where it is. */
function fingerFor(stretched: number): number {
  'worklet'
  return -STRETCH * Math.log(1 - Math.min(stretched, STRETCH - 1) / STRETCH)
}

/** Plain functions for the worklet to hand back to JS; a method read off an object may not survive the trip. */
const armedTick = () => haptic.tick()

const Pull = createContext<SharedValue<number> | null>(null)

/** One part of a pulled page. `order` counts from the top: 0 moves with the page, higher parts lag further behind. */
export function PullPart({
  children,
  order,
  style,
}: {
  children: ReactNode
  order: number
  style?: StyleProp<ViewStyle>
}) {
  const pull = useContext(Pull)
  const reduceMotion = useReducedMotion()
  const drift = useAnimatedStyle(() => ({
    transform: [{ translateY: pull && !reduceMotion ? pull.get() * order * SPREAD : 0 }],
  }))
  return <Animated.View style={[style, drift]}>{children}</Animated.View>
}

export function PullScroll({
  children,
  onRefresh,
  refreshing,
  ...scrollProps
}: Omit<ScrollViewProps, 'onScroll' | 'overScrollMode' | 'refreshControl'> & {
  children: ReactNode
  onRefresh: () => void
  /** A refresh is still running: the page still stretches, but a release does not start another. */
  refreshing: boolean
}) {
  const list = useAnimatedRef<Animated.ScrollView>()
  const scrollY = useSharedValue(0)
  const pull = useSharedValue(0)
  /** Finger travel at the moment the list reached its top, so a scroll up that runs into the top can pull on. */
  const base = useSharedValue(0)
  const armed = useSharedValue(false)

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y)
  })

  const native = Gesture.Native()
  const drag = Gesture.Pan()
    .activeOffsetY([-8, 8])
    // A sideways swipe (a segmented switch, the chart) is not a pull.
    .failOffsetX([-24, 24])
    .onBegin(() => {
      armed.set(false)
      // Grabbing the page while it springs back catches it where it is instead of letting it jump.
      if (pull.get() > 0) {
        cancelAnimation(pull)
        base.set(-fingerFor(pull.get()))
        return
      }
      base.set(0)
    })
    // A worklet on the UI thread, not a read during render: the compiler mistakes the animated ref for one.
    // eslint-disable-next-line react-hooks/refs
    .onUpdate((event) => {
      // Still scrolling back to the top: whatever the finger did so far belongs to the scroll.
      if (scrollY.get() > 0 && pull.get() === 0) {
        base.set(event.translationY)
        return
      }
      const finger = event.translationY - base.get()
      if (finger <= 0) {
        pull.set(0)
        return
      }
      const next = stretch(finger)
      pull.set(next)
      // The list stays at its top while the page stretches, so it does not scroll along under the finger.
      scrollTo(list, 0, 0, false)
      const over = next >= TRIGGER
      if (over !== armed.get()) {
        armed.set(over)
        if (over) scheduleOnRN(armedTick)
      }
    })
    .onFinalize(() => {
      if (pull.get() === 0) return
      const refresh = pull.get() >= TRIGGER && !refreshing
      pull.set(withSpring(0, refresh ? BOUNCE : SETTLE))
      if (refresh) scheduleOnRN(onRefresh)
    })
  const gesture = Gesture.Simultaneous(drag, native)

  const page = useAnimatedStyle(() => ({ transform: [{ translateY: pull.get() }] }))

  return (
    <Pull.Provider value={pull}>
      <GestureDetector gesture={gesture}>
        <Animated.ScrollView
          {...scrollProps}
          onScroll={onScroll}
          overScrollMode="never"
          ref={list}
          scrollEventThrottle={16}
        >
          <Animated.View style={[{ flexGrow: 1 }, page]}>{children}</Animated.View>
        </Animated.ScrollView>
      </GestureDetector>
    </Pull.Provider>
  )
}
