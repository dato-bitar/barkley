// The list of alerts: one head per day, one row per bark. The texts come from the server unchanged
// (proxy/src/barks-rules.ts); this file only places them (alerts_list.py, step 4).
import { StyleSheet, View } from 'react-native'

import type { InboxBark } from '@/features/barkley/data-access/local-store'
import type { TokenFace } from '@/features/barkley/data-access/token-faces'
import { type AlertDay, barkBadge, type BadgeTone, titleSymbol } from '@/features/barkley/util/alerts-view'
import { clockTime } from '@/features/barkley/util/format'
import { AppText, Icon, Rows, Tap, TokenAvatar } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, font, radius, size, space } from '@/features/ui/theme'

/** Measured from the design: the badge at the logo's corner, its ring in the paper colour, and the unread dot. */
const BADGE = 20
const BADGE_ICON = 12
const BADGE_RING = 2
const BADGE_OVERHANG = -4
const DOT = 8

/** Red only where something really is wrong; ink when the bark does not say which way a verdict moved. */
const BADGE_FILL: Record<BadgeTone, string> = {
  high: color.badgeHigh,
  low: color.badgeLow,
  medium: color.badgeMid,
  unknown: color.ink,
}

function AlertRow({ bark, face, onPress }: { bark: InboxBark; face?: TokenFace; onPress: () => void }) {
  const badge = barkBadge(bark)
  const time = clockTime(bark.createdAt)
  const spoken = [bark.title, bark.body, time, bark.read ? '' : 'Unread'].filter((part) => !!part).join(', ')

  return (
    <Tap accessibilityHint="Opens the token" accessibilityLabel={spoken} onPress={onPress} style={styles.row}>
      <View>
        <TokenAvatar
          size={size.rowIcon}
          symbol={face?.symbol ?? titleSymbol(bark.title) ?? undefined}
          uri={face?.imageUrl ?? undefined}
        />
        <View style={[styles.badge, { backgroundColor: BADGE_FILL[badge.tone] }]}>
          <Icon color={color.white} name={badge.icon} size={BADGE_ICON} />
        </View>
      </View>
      <View style={styles.text}>
        <AppText numberOfLines={2} style={bark.read ? undefined : styles.unread} variant="rowTitle">
          {bark.title}
        </AppText>
        <AppText color={color.muted} numberOfLines={2} variant="caption">
          {bark.body}
        </AppText>
      </View>
      <View style={styles.end}>
        <AppText color={color.muted} variant="note">
          {time}
        </AppText>
        {bark.read ? null : <View style={styles.dot} />}
      </View>
    </Tap>
  )
}

export function AlertsList({
  days,
  faces,
  onOpen,
}: {
  days: readonly AlertDay<InboxBark>[]
  /** Logo and symbol per mint, as far as the app already knows them. */
  faces: Map<string, TokenFace>
  onOpen: (bark: InboxBark) => void
}) {
  return (
    <View style={styles.list}>
      {days.map((day) => (
        <View key={day.key}>
          <AppText variant="head">{day.label}</AppText>
          <View style={styles.rows}>
            <Rows>
              {day.items.map((bark) => (
                <AlertRow bark={bark} face={faces.get(bark.mint)} key={bark.id} onPress={() => onOpen(bark)} />
              ))}
            </Rows>
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    borderColor: color.paper,
    borderRadius: radius.full,
    borderWidth: BADGE_RING,
    bottom: BADGE_OVERHANG,
    height: BADGE,
    justifyContent: 'center',
    position: 'absolute',
    right: BADGE_OVERHANG,
    width: BADGE,
  },
  dot: { backgroundColor: color.ink, borderRadius: radius.full, height: DOT, width: DOT },
  end: { alignItems: 'flex-end', gap: space.xs },
  // 32 between two days, measured from the last line you see to the next day's capitals.
  list: { gap: visibleGap(space.section, inkInset('caption').below, inkInset('head').above) },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: size.row, paddingVertical: space.sm },
  // 12 from the day to its first logo, which has no slack of its own.
  rows: { marginTop: visibleGap(space.md, inkInset('head').below) },
  text: { flex: 1, gap: 2, minWidth: 0 },
  unread: { fontFamily: font.textBold },
})
