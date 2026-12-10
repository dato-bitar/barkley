import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, Text, View } from 'react-native'

import { TokenAvatar } from '@/features/barkley/ui/token-avatar'

export interface TokenRowProps {
  imageUrl: string | null
  symbol: string | null
  name: string | null
  subtitle: string
  badge?: { label: string; color: string }
  onPress: () => void
}

export function TokenRow({ imageUrl, symbol, name, subtitle, badge, onPress }: TokenRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-xl bg-neutral-100 p-3 active:opacity-70 dark:bg-neutral-900"
      onPress={onPress}
    >
      <TokenAvatar imageUrl={imageUrl} symbol={symbol} />
      <View className="flex-1">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
          {name ?? symbol ?? 'Unknown token'}
        </Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {badge ? (
        <View className="rounded-full px-3 py-1" style={{ backgroundColor: `${badge.color}22` }}>
          <Text className="text-xs font-bold" style={{ color: badge.color }}>
            {badge.label}
          </Text>
        </View>
      ) : (
        <Ionicons color="#9CA3AF" name="chevron-forward" size={18} />
      )}
    </Pressable>
  )
}
