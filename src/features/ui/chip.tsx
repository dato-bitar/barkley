// A small mark: a chain, a name, a state. Never a verdict — that is VerdictPill.
import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { useOnDark } from '@/features/ui/stage'
import { color, radius, size, space } from '@/features/ui/theme'

const ICON = 14
const PAD_H = 10

export function Chip({
  background,
  icon,
  label,
  onDark,
  tint,
}: {
  background?: string
  icon?: IconName
  label: string
  onDark?: boolean
  tint?: string
}) {
  const stageIsDark = useOnDark()
  const dark = onDark ?? stageIsDark
  const text = tint ?? (dark ? color.white : color.ink)

  return (
    <View style={[styles.chip, { backgroundColor: background ?? (dark ? color.glassOnDark : color.glassOnLight) }]}>
      {icon ? <Icon color={text} name={icon} size={ICON} /> : null}
      <AppText color={text} numberOfLines={1} variant="chip">
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: space.xs,
    height: size.pill,
    paddingHorizontal: PAD_H,
  },
})
