import { Text, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { formatChange, formatPrice, formatUsdCompact } from '@/features/barkley/ui/risk-style'

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-1 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
      <Text className="text-xs uppercase text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text className="text-lg font-semibold text-neutral-900 dark:text-white" style={color ? { color } : undefined}>
        {value}
      </Text>
    </View>
  )
}

export function MarketStats({ market }: { market: RiskReport['market'] }) {
  const change = market.priceChange24hPct
  const changeColor = change === null ? undefined : change < 0 ? '#DC2626' : '#16A34A'
  return (
    <View className="flex-row flex-wrap gap-2">
      <Stat label="Price" value={formatPrice(market.priceUsd)} />
      <Stat color={changeColor} label="24h" value={formatChange(change)} />
      <Stat label="Liquidity" value={formatUsdCompact(market.liquidityUsd)} />
      <Stat label="Market cap" value={formatUsdCompact(market.marketCapUsd)} />
    </View>
  )
}
