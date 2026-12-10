import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import type { Signal } from '@/features/barkley/data-access/barkley-api'
import { STATUS_COLOR, STATUS_ICON } from '@/features/barkley/ui/risk-style'

const ORDER = { bad: 0, warn: 1, good: 2, unknown: 3 } as const

function SignalRow({ signal }: { signal: Signal }) {
  const color = STATUS_COLOR[signal.status]
  return (
    <View className="flex-row gap-3 py-3">
      <Ionicons color={color} name={STATUS_ICON[signal.status]} size={22} style={{ marginTop: 1 }} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className="flex-1 text-base font-semibold text-neutral-900 dark:text-white">{signal.label}</Text>
          {signal.value ? (
            <Text className="text-base font-semibold" style={{ color }}>
              {signal.value}
            </Text>
          ) : null}
        </View>
        <Text className="text-sm leading-5 text-neutral-600 dark:text-neutral-300">{signal.detail}</Text>
      </View>
    </View>
  )
}

export function SignalList({ signals }: { signals: Signal[] }) {
  // Red flags first: the user should never have to scroll to find the reason for a "High risk" verdict.
  const sorted = [...signals].sort((a, b) => ORDER[a.status] - ORDER[b.status])
  return (
    <Card className="px-4 py-1">
      <Card.Body>
        {sorted.map((signal, index) => (
          <View key={signal.id} className={index > 0 ? 'border-t border-neutral-200 dark:border-neutral-800' : ''}>
            <SignalRow signal={signal} />
          </View>
        ))}
      </Card.Body>
    </Card>
  )
}
