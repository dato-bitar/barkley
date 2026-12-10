// Base building blocks every screen uses: text, icon, logo. Barkley himself lives in barkley.tsx.
import type { ReactNode } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'
import { SvgXml } from 'react-native-svg'

import { ICONS, type IconName } from '@/features/ui/generated/icons'
import { LOGO } from '@/features/ui/generated/logo'
import { color as palette, maxTextScale, type as typeScale, type TypeVariant } from '@/features/ui/theme'

export function AppText({
  variant = 'body',
  color = palette.ink,
  style,
  numberOfLines,
  children,
}: {
  variant?: TypeVariant
  color?: string
  style?: StyleProp<TextStyle>
  numberOfLines?: number
  children: ReactNode
}) {
  return (
    <Text
      maxFontSizeMultiplier={maxTextScale}
      numberOfLines={numberOfLines}
      style={[typeScale[variant], { color }, style]}
    >
      {children}
    </Text>
  )
}

export function Icon({ name, size = 20, color = palette.ink }: { name: IconName; size?: number; color?: string }) {
  const xml = `<svg viewBox="0 0 256 256"><g fill="currentColor">${ICONS[name]}</g></svg>`
  return <SvgXml color={color} height={size} width={size} xml={xml} />
}

export function LogoMark({ size = 28, variant = 'brand' }: { size?: number; variant?: keyof typeof LOGO }) {
  return <SvgXml height={size} width={size} xml={`<svg viewBox="0 0 100 100">${LOGO[variant]}</svg>`} />
}
