// The floating tab bar. Icon and word always, active tab on grey and filled. No brand blue in here.
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/features/ui/generated/icons'
import { AppText, Icon } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, radius, shadow, size, space } from '@/features/ui/theme'

const ICON = 22
/** Measured from the reference: 2 between icon and word. */
const TIGHT = 2

export type DockTab = { activeIcon: IconName; icon: IconName; label: string }

/** Keys are route names; a route the map does not name stays out of the dock. */
export const DOCK_TABS: Record<string, DockTab> = {
  '(check)': { activeIcon: 'searchFill', icon: 'search', label: 'Check' },
  wallet: { activeIcon: 'walletFill', icon: 'wallet', label: 'Wallet' },
  barks: { activeIcon: 'bell', icon: 'bell', label: 'Alerts' },
}

export function Dock({
  badges = {},
  emitter,
  insets,
  navigateToTab,
  state,
  tabs = DOCK_TABS,
}: BottomTabBarProps & {
  /** Unread counts by route name; a red dot on the icon above zero. */
  badges?: Record<string, number>
  tabs?: Record<string, DockTab>
}) {
  const shown = state.routes.filter((route) => tabs[route.name])
  // Detail pages (report, scan, radar) are pushed inside a tab's stack: they show without the dock, as in Snokk.
  type Nested = { state?: { index?: number; routes?: { name: string }[] } }
  const nested = (state.routes[state.index] as Nested | undefined)?.state
  const open = nested?.routes?.[nested.index ?? 0]
  if (open && open.name !== 'index') return null

  return (
    <View style={[styles.dock, { bottom: space.page + insets.bottom }]}>
      {shown.map((route) => {
        const tab = tabs[route.name]
        const focused = state.routes[state.index]?.key === route.key

        return (
          <Tap
            accessibilityLabel={
              (badges[route.name] ?? 0) > 0 ? `${tab.label}, ${badges[route.name]} unread` : tab.label
            }
            accessibilityRole="tab"
            background={focused ? color.surface : undefined}
            key={route.key}
            onPress={() => {
              const event = emitter.emit({ canPreventDefault: true, target: route.key, type: 'tabPress' })
              if (!focused && !event.defaultPrevented) {
                navigateToTab(route.key)
              }
            }}
            selected={focused}
            style={styles.tab}
          >
            <View>
              <Icon color={focused ? color.ink : color.muted} name={focused ? tab.activeIcon : tab.icon} size={ICON} />
              {(badges[route.name] ?? 0) > 0 ? <View style={styles.dot} /> : null}
            </View>
            <AppText color={focused ? color.ink : color.muted} variant="tab">
              {tab.label}
            </AppText>
          </Tap>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  dot: {
    backgroundColor: color.high,
    borderColor: color.white,
    borderRadius: radius.full,
    borderWidth: 1.5,
    height: 9,
    position: 'absolute',
    right: -3,
    top: -2,
    width: 9,
  },
  dock: {
    ...shadow.floating,
    backgroundColor: color.dock,
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: space.xs,
    height: size.dock,
    left: space.lg,
    padding: space.sm,
    position: 'absolute',
    right: space.lg,
    zIndex: 5,
  },
  tab: {
    alignItems: 'center',
    borderRadius: radius.full,
    flex: 1,
    gap: TIGHT,
    justifyContent: 'center',
  },
})
