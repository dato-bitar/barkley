// The two chores under the tokens: approvals somebody else could use, and airdrop junk to sweep out.
// Each one is a single row with one button, and each one only appears when there is something to do.
import { StyleSheet, View } from 'react-native'

import { cleanupChoreText } from '@/features/barkley/util/wallet-view'
import { AppText, Button, Icon } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, radius, space } from '@/features/ui/theme'

/** Measured from the design: the row, its white icon circle, and the two row heights. */
const ROW_RADIUS = 24
const CIRCLE = 40
const ICON = 20
const DANGER_HEIGHT = 76
const CHORE_HEIGHT = 92
/** The light red of a real danger. The theme's soft red, so no screen invents a colour. */
const DANGER_BACKGROUND = color.highSoft

/** One card, one thing to do. The Alerts tab borrows it for "Notifications are off" (alerts_states.py). */
export function ChoreRow({
  background,
  button,
  height = CHORE_HEIGHT,
  icon,
  iconTint,
  note,
  title,
}: {
  background: string
  button: { danger?: boolean; label: string; loading?: boolean; onPress: () => void }
  height?: number
  icon: IconName
  iconTint: string
  note: string
  title: string
}) {
  return (
    <View style={[styles.row, { backgroundColor: background, height }]}>
      <View style={styles.circle}>
        <Icon color={iconTint} name={icon} size={ICON} />
      </View>
      <View style={styles.text}>
        <AppText numberOfLines={1} variant="rowTitle">
          {title}
        </AppText>
        <AppText color={color.muted} numberOfLines={1} variant="caption">
          {note}
        </AppText>
      </View>
      <Button
        label={button.label}
        loading={button.loading}
        onPress={button.onPress}
        small
        variant={button.danger ? 'danger' : 'primary'}
      />
    </View>
  )
}

/** Tokens an onchain delegate may move without you. A real danger, so it is the only red thing here. */
export function RevokeChore({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <ChoreRow
      background={DANGER_BACKGROUND}
      button={{ danger: true, label: 'Revoke', onPress }}
      height={DANGER_HEIGHT}
      icon="lock"
      iconTint={color.high}
      note="without your signature"
      title={`${count} ${count === 1 ? 'token' : 'tokens'} can be moved`}
    />
  )
}

/** Unwanted airdrops and leftover accounts. Grey, not a warning colour: junk is a chore, not a danger. */
export function CleanupChore({
  empty,
  junkCount,
  onPress,
}: {
  /** The empty accounts that can be closed, with the rent the server priced for them. */
  empty: { count: number; exact: boolean; solBack: number }
  junkCount: number
  onPress: () => void
}) {
  const { note, title } = cleanupChoreText(junkCount, empty)
  return (
    <ChoreRow
      background={color.surface}
      button={{ label: 'Clean up', onPress }}
      height={CHORE_HEIGHT}
      icon="broom"
      iconTint={color.ink}
      note={note}
      title={title}
    />
  )
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: radius.full,
    height: CIRCLE,
    justifyContent: 'center',
    width: CIRCLE,
  },
  row: {
    alignItems: 'center',
    borderRadius: ROW_RADIUS,
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  text: { flex: 1, gap: 2, minWidth: 0 },
})
