// Rows, not boxes. 64 high, a line between them that starts at the text.
import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, radius, size, space, VERDICT } from '@/features/ui/theme'

const ICON = 18
/** The star that marks a favorite: small enough to sit behind the name without shouting. */
const STAR = 13
/** The line starts where the text starts: the leading circle plus the gap. */
const DIVIDER_INSET = size.rowIcon + space.md

export type IconCircleVariant = 'bad' | 'warn' | 'good' | 'neutral'

const CIRCLE: Record<IconCircleVariant, { background: string; tint: string }> = {
  bad: { background: VERDICT.high.stage, tint: VERDICT.high.ink },
  good: { background: VERDICT.low.stage, tint: VERDICT.low.ink },
  neutral: { background: color.surface, tint: color.ink },
  warn: { background: VERDICT.medium.stage, tint: VERDICT.medium.ink },
}

/** The 40 circle at the start of a row, when there is no token picture. */
export function IconCircle({ icon, variant = 'neutral' }: { icon: IconName; variant?: IconCircleVariant }) {
  const look = CIRCLE[variant]
  return (
    <View style={[styles.circle, { backgroundColor: look.background }]}>
      <Icon color={look.tint} name={icon} size={ICON} />
    </View>
  )
}

/** The filled star behind the name of a token you starred. */
export function FavoriteStar() {
  return <Icon color={color.ink} name="starFill" size={STAR} />
}

/** The grey arrow that says a row opens something. */
export function Chevron() {
  return <Icon color={color.muted} name="caretRight" size={ICON} />
}

/** Stacks a value over a mark at the end of a row. */
export function RowEnd({ children }: { children: ReactNode }) {
  return <View style={styles.end}>{children}</View>
}

export function Row({
  accessibilityHint,
  favorite = false,
  leading,
  onPress,
  subtitle,
  title,
  trailing,
  trailingLabel,
}: {
  accessibilityHint?: string
  /** One of your favorites: a small star sits behind the name. */
  favorite?: boolean
  leading?: ReactNode
  onPress?: () => void
  subtitle?: string
  title: string
  trailing?: ReactNode
  /** What the mark at the end of the row says, for a screen reader: "High risk", "Possible copycat". */
  trailingLabel?: string
}) {
  const body = (
    <>
      {leading}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <AppText color={color.ink} numberOfLines={1} style={styles.titleText} variant="rowTitle">
            {title}
          </AppText>
          {favorite ? <FavoriteStar /> : null}
        </View>
        {subtitle ? (
          <AppText color={color.muted} numberOfLines={2} variant="caption">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </>
  )

  if (!onPress) {
    return <View style={styles.row}>{body}</View>
  }

  const spoken = [title, favorite ? 'in favorites' : '', subtitle, trailingLabel].filter((part) => !!part).join(', ')

  return (
    <Tap accessibilityHint={accessibilityHint} accessibilityLabel={spoken} onPress={onPress} style={styles.row}>
      {body}
    </Tap>
  )
}

/** Holds rows together and draws the lines: none above the first, none below the last. */
export function Rows({ children, dividerInset = DIVIDER_INSET }: { children: ReactNode; dividerInset?: number }) {
  const items = Children.toArray(children).filter(isValidElement)

  return (
    <View>
      {items.map((child, index) => (
        <Fragment key={child.key ?? index}>
          {index > 0 ? <View style={[styles.divider, { marginLeft: dividerInset }]} /> : null}
          {child}
        </Fragment>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: size.rowIcon,
    justifyContent: 'center',
    width: size.rowIcon,
  },
  divider: { backgroundColor: color.line, height: StyleSheet.hairlineWidth },
  end: { alignItems: 'flex-end', gap: space.xs },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    minHeight: size.row,
    paddingVertical: space.sm,
  },
  text: { flex: 1, minWidth: 0 },
  titleLine: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  titleText: { flexShrink: 1 },
})
