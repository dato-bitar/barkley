import { Image, Text, View } from 'react-native'

export function TokenAvatar({ imageUrl, symbol, size = 40 }: { imageUrl: string | null; symbol: string | null; size?: number }) {
  // GeckoTerminal uses "missing.png" placeholders for tokens without a logo.
  if (imageUrl && !imageUrl.includes('missing')) {
    return <Image source={{ uri: imageUrl }} style={{ borderRadius: size / 2, height: size, width: size }} />
  }
  return (
    <View
      className="items-center justify-center bg-neutral-200 dark:bg-neutral-800"
      style={{ borderRadius: size / 2, height: size, width: size }}
    >
      <Text className="font-bold text-neutral-600 dark:text-neutral-300">{(symbol ?? '?').slice(0, 2).toUpperCase()}</Text>
    </View>
  )
}
