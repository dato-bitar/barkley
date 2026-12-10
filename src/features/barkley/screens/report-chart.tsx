// The price line: ink 2px over a soft fill, and your finger can walk along it (token_market.py, step 6).
import { useState } from 'react'
import { Platform, StyleSheet, Vibration, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import type { ChartPoint } from '@/features/barkley/data-access/barkley-api'
import { Skeleton } from '@/features/ui'
import { color, radius } from '@/features/ui/theme'

/** Measured from the design: the box, and how far the line stays inside it at the top and the bottom. */
export const CHART_HEIGHT = 150
export const CHART_INSET = 8
const LINE = 2
const DOT = 4
const FINGER_DOT = 5
const MARKER_OPACITY = 0.35
const FILL_OPACITY = 0.7
/** A short tap on the phone when the finger lands on the line, as every exchange app does it. */
const BUZZ_MS = 10

function buzz(): void {
  // Android has the permission in the manifest; everywhere else this stays quiet.
  if (Platform.OS === 'android') Vibration.vibrate(BUZZ_MS)
}

function path(points: readonly ChartPoint[], width: number): { area: string; line: string; x: number[]; y: number[] } {
  const low = Math.min(...points.map((point) => point.c))
  const high = Math.max(...points.map((point) => point.c))
  const span = high - low || 1
  const inner = CHART_HEIGHT - CHART_INSET * 2
  const x = points.map((_, at) => (at / (points.length - 1)) * width)
  const y = points.map((point) => CHART_HEIGHT - CHART_INSET - ((point.c - low) / span) * inner)
  const line = x.map((at, index) => `${index === 0 ? 'M' : 'L'}${at.toFixed(1)} ${y[index].toFixed(1)}`).join(' ')
  return { area: `${line} L${width.toFixed(1)} ${CHART_HEIGHT} L0 ${CHART_HEIGHT} Z`, line, x, y }
}

/**
 * Draws the line and reports which point the finger is on (null once it lets go). Horizontal movement wins
 * over the page's scrolling, so walking the line never drags the page along.
 */
export function PriceChart({
  loading,
  onScrub,
  points,
  scrubbed,
}: {
  loading: boolean
  onScrub: (at: number | null) => void
  points: readonly ChartPoint[]
  /** Which point the finger is on, so the line can mark it. */
  scrubbed: number | null
}) {
  const [width, setWidth] = useState(0)
  const drawable = points.length > 1 && width > 0
  const shape = drawable ? path(points, width) : null

  const at = (x: number) => {
    const share = Math.min(1, Math.max(0, x / Math.max(1, width)))
    return Math.round(share * (points.length - 1))
  }

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .onBegin((event) => {
      buzz()
      onScrub(at(event.x))
    })
    .onUpdate((event) => onScrub(at(event.x)))
    .onFinalize(() => onScrub(null))

  return (
    <GestureDetector gesture={pan}>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.box}>
        {!shape ? (
          loading ? (
            <Skeleton height={CHART_HEIGHT} radius={radius.lg} />
          ) : null
        ) : (
          <Svg height={CHART_HEIGHT} width={width}>
            <Path d={shape.area} fill={color.surface} fillOpacity={FILL_OPACITY} />
            <Path
              d={shape.line}
              fill="none"
              stroke={color.ink}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={LINE}
            />
            {scrubbed === null ? (
              <Circle cx={shape.x[points.length - 1]} cy={shape.y[points.length - 1]} fill={color.ink} r={DOT} />
            ) : (
              <>
                <Line
                  stroke={color.ink}
                  strokeOpacity={MARKER_OPACITY}
                  strokeWidth={1}
                  x1={shape.x[scrubbed]}
                  x2={shape.x[scrubbed]}
                  y1={0}
                  y2={CHART_HEIGHT}
                />
                <Circle cx={shape.x[scrubbed]} cy={shape.y[scrubbed]} fill={color.ink} r={FINGER_DOT} />
              </>
            )}
          </Svg>
        )}
      </View>
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  box: { height: CHART_HEIGHT, justifyContent: 'center' },
})
