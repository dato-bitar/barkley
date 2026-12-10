import { Linking, Pressable, Text } from 'react-native'

// Required by the CoinGecko attribution guide: https://brand.coingecko.com/resources/attribution-guide
export function CoinGeckoAttribution({ url = 'https://www.coingecko.com/en/api' }: { url?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(url)}>
      <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
        Data by <Text className="font-semibold underline">CoinGecko API</Text>
      </Text>
    </Pressable>
  )
}
