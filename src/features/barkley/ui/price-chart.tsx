import { useState } from 'react'
import { Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import type { ChartPoint } from '@/features/barkley/data-access/barkley-api'

const HEIGHT = 120

function toPath(points: ChartPoint[], width: number): string {
  const prices = points.map((p) => p.c)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const range = max - min || 1
  const step = width / Math.max(points.length - 1, 1)
  return points
    .map((p, i) => {
      const x = i * step
      const y = HEIGHT - ((p.c - min) / range) * (HEIGHT - 8) - 4
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

export function PriceChart({ points }: { points: ChartPoint[] }) {
  const [width, setWidth] = useState(0)
  if (points.length < 2) return null
  const first = points[0]?.c ?? 0
  const last = points.at(-1)?.c ?? 0
  const color = last >= first ? '#16A34A' : '#DC2626'

  return (
    <View className="gap-1" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text className="text-xs uppercase text-neutral-500 dark:text-neutral-400">Price, last 48 hours</Text>
      {width > 0 ? (
        <Svg height={HEIGHT} width={width}>
          <Path d={toPath(points, width)} fill="none" stroke={color} strokeWidth={2} />
        </Svg>
      ) : (
        <View style={{ height: HEIGHT }} />
      )}
    </View>
  )
}
