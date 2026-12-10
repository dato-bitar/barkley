// One main button per page (ink), a second one on grey, a red one for taking something back, a text button
// for the rest. `small` makes the pill that sits at the end of a row instead of standing on its own.
import { ActivityIndicator, StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, radius, size, space } from '@/features/ui/theme'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'text'

const ICON = 20
/** A disabled button stays in place and loses its weight. */
const DISABLED_OPACITY = 0.4

const LOOK: Record<ButtonVariant, { background?: string; pressed?: string; tint: string }> = {
  danger: { background: color.high, pressed: color.highInk, tint: color.white },
  primary: { background: color.ink, pressed: color.inkPressed, tint: color.white },
  secondary: { background: color.surface, pressed: color.surfacePressed, tint: color.ink },
  text: { tint: color.ink },
}

export function Button({
  accessibilityHint,
  disabled = false,
  fullWidth,
  icon,
  label,
  loading = false,
  onPress,
  small = false,
  variant = 'primary',
}: {
  accessibilityHint?: string
  disabled?: boolean
  fullWidth?: boolean
  icon?: IconName
  label: string
  loading?: boolean
  onPress?: () => void
  /** The pill at the end of a row: 44 high and only as wide as its word. */
  small?: boolean
  variant?: ButtonVariant
}) {
  const look = LOOK[variant]
  const wide = fullWidth ?? (variant !== 'text' && !small)

  return (
    <Tap
      accessibilityHint={accessibilityHint}
      accessibilityLabel={label}
      background={look.background}
      busy={loading}
      disabled={disabled || loading}
      onPress={onPress}
      pressedBackground={look.pressed}
      style={[
        styles.base,
        variant === 'text' ? styles.text : small ? styles.pill : styles.solid,
        wide ? styles.wide : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <View style={[styles.content, loading ? styles.hidden : null]}>
        {icon ? <Icon color={look.tint} name={icon} size={ICON} /> : null}
        <AppText color={look.tint} numberOfLines={1} variant="button">
          {label}
        </AppText>
      </View>
      {loading ? (
        <View pointerEvents="none" style={styles.spinner}>
          <ActivityIndicator color={look.tint} />
        </View>
      ) : null}
    </Tap>
  )
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radius.full,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  content: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  disabled: { opacity: DISABLED_OPACITY },
  hidden: { opacity: 0 },
  pill: { height: size.buttonSmall, paddingHorizontal: space.lg },
  solid: { height: size.button, paddingHorizontal: space.group },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  text: { height: size.tap, paddingHorizontal: space.md },
  wide: { alignSelf: 'stretch', width: '100%' },
})
