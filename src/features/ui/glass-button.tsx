// A circle with one symbol: back, share, bell, switch wallet. 44 wide. On a coloured stage it is glass;
// on the off-white paper there is nothing to shine through, so `surface` fills it grey instead.
import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { useOnDark } from '@/features/ui/stage'
import { Tap } from '@/features/ui/tap'
import { color, radius, size, space } from '@/features/ui/theme'

const ICON = 20
/** Badge, measured from the reference: 16 wide, 6 in from the corner. */
const BADGE = space.lg
const BADGE_INSET = 6

export function GlassButton({
  badge,
  icon,
  label,
  onDark,
  onPress,
  surface = false,
}: {
  /** A count; nothing is drawn below 1. */
  badge?: number
  icon: IconName
  /** Spoken name of the button, since it carries no word. */
  label: string
  onDark?: boolean
  onPress?: () => void
  /** Filled grey instead of glass, for the circles that sit on the paper. */
  surface?: boolean
}) {
  const stageIsDark = useOnDark()
  const dark = !surface && (onDark ?? stageIsDark)
  const count = badge && badge > 0 ? badge : null

  return (
    <Tap
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      background={surface ? color.surface : dark ? color.glassOnDark : color.glassOnLight}
      onPress={onPress}
      pressedBackground={surface ? color.surfacePressed : undefined}
      style={styles.circle}
    >
      <Icon color={dark ? color.white : color.ink} name={icon} size={ICON} />
      {count ? (
        <View style={styles.badge}>
          <AppText color={color.white} variant="tab">
            {count}
          </AppText>
        </View>
      ) : null}
    </Tap>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: color.ink,
    borderRadius: radius.full,
    height: BADGE,
    justifyContent: 'center',
    minWidth: BADGE,
    paddingHorizontal: space.xs,
    position: 'absolute',
    right: BADGE_INSET,
    top: BADGE_INSET,
  },
  circle: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: size.glass,
    justifyContent: 'center',
    width: size.glass,
  },
})
