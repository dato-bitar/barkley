// Token pictures stay small: 20 in a mark, 28 on a card, 40 in a row, 56 beside the name on its own page.
// Never bigger, never a hero image.
import { useState } from 'react'
import { Image, Platform, StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui/primitives'
import { color, radius, size, type TypeVariant } from '@/features/ui/theme'

export type TokenAvatarSize = 20 | 28 | 40 | 56

const LETTER: Record<TokenAvatarSize, TypeVariant> = { 20: 'tab', 28: 'chip', 40: 'label', 56: 'score' }

/** GeckoTerminal's image host answers Android's default "okhttp" agent with 403, so Barkley names itself. */
const HEADERS = Platform.OS === 'android' ? { 'User-Agent': 'Barkley/1.0 (Android)' } : undefined

export function TokenAvatar({
  size: diameter = size.tokenRow,
  symbol,
  uri,
}: {
  size?: TokenAvatarSize
  /** Used for the fallback letter and the spoken name. */
  symbol?: string
  uri?: string | null
}) {
  // Remembers which picture failed, so a new address for the same avatar gets its own try.
  const [failed, setFailed] = useState<string | null>(null)
  const shape = { borderRadius: radius.full, height: diameter, width: diameter }
  const letter = (symbol ?? '?').trim().charAt(0).toUpperCase()

  if (!uri || failed === uri) {
    return (
      <View accessible accessibilityLabel={symbol} style={[styles.fallback, shape]}>
        <AppText color={color.ink} variant={LETTER[diameter]}>
          {letter}
        </AppText>
      </View>
    )
  }

  return (
    <Image
      accessibilityIgnoresInvertColors
      accessibilityLabel={symbol}
      onError={() => setFailed(uri)}
      source={{ headers: HEADERS, uri }}
      style={[styles.fallback, shape]}
    />
  )
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', backgroundColor: color.surface, justifyContent: 'center' },
})
