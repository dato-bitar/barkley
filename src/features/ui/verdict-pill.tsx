// The verdict as a mark: colour never alone, always a sign and a word.
import { StyleSheet, View } from 'react-native'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import type { BarkleyPose } from '@/features/ui/barkley-art'
import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { radius, size, space, UNKNOWN_VERDICT, VERDICT } from '@/features/ui/theme'

const ICON = 14
const PAD_H = 10

export type VerdictLevel = RiskLevel | 'unknown'

export type VerdictLook = {
  icon: IconName
  ink: string
  label: string
  onDark: boolean
  pose: BarkleyPose
  stage: string
  voice: string
}

/** Stage colour, text colour, sign, pose and line for a level — including "no data". */
export function verdictLook(level: VerdictLevel): VerdictLook {
  return level === 'unknown' ? UNKNOWN_VERDICT : VERDICT[level]
}

export function VerdictPill({ label, level }: { label?: string; level: VerdictLevel }) {
  const look = verdictLook(level)

  return (
    <View style={[styles.pill, { backgroundColor: look.stage }]}>
      <Icon color={look.ink} name={look.icon} size={ICON} />
      <AppText color={look.ink} numberOfLines={1} variant="chip">
        {label ?? look.label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: space.xs,
    height: size.pill,
    paddingHorizontal: PAD_H,
  },
})
