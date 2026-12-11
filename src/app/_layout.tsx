import '../global.css'

import { usePathname } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'

import { BarksWatcher } from '@/features/barkley/data-access/barks-watch'
import { useUnseenBarkCount } from '@/features/barkley/data-access/local-store'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { color, font } from '@/features/ui/theme'

/** The tab roots. Every other page is pushed inside a tab and covers the bar, as Android apps do. */
const TAB_ROOTS = new Set(['/', '/wallet', '/barks'])

const PAGE = { backgroundColor: color.paper }

/**
 * Android's own navigation bar (FRONTEND-BUILD.md, decided 10.12.): the system handles the gesture edge,
 * font scaling, TalkBack and the ripple. White bar, the active tab on the grey pill, no brand blue.
 */
function Tabs() {
  const unseen = useUnseenBarkCount()
  const pathname = usePathname()

  return (
    <NativeTabs
      backgroundColor={color.white}
      badgeBackgroundColor={color.high}
      hidden={!TAB_ROOTS.has(pathname)}
      iconColor={{ default: color.muted, selected: color.ink }}
      indicatorColor={color.surface}
      labelStyle={{
        default: { color: color.muted, fontFamily: font.textSemi },
        selected: { color: color.ink, fontFamily: font.textSemi },
      }}
      labelVisibilityMode="labeled"
      rippleColor={color.surfacePressed}
    >
      <NativeTabs.Trigger contentStyle={PAGE} name="(check)">
        <NativeTabs.Trigger.Icon
          src={{
            default: require('../../assets/images/tabs/tab-search.png'),
            selected: require('../../assets/images/tabs/tab-search-fill.png'),
          }}
        />
        <NativeTabs.Trigger.Label>Check</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger contentStyle={PAGE} name="wallet">
        <NativeTabs.Trigger.Icon
          src={{
            default: require('../../assets/images/tabs/tab-wallet.png'),
            selected: require('../../assets/images/tabs/tab-wallet-fill.png'),
          }}
        />
        <NativeTabs.Trigger.Label>Wallet</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* The route stays `barks`; what the user reads is "Alerts". The badge counts what the tab has not shown yet. */}
      <NativeTabs.Trigger contentStyle={PAGE} name="barks">
        <NativeTabs.Trigger.Icon src={require('../../assets/images/tabs/tab-bell.png')} />
        <NativeTabs.Trigger.Label>Alerts</NativeTabs.Trigger.Label>
        {/* Only when there is something: the library ignores `hidden` once the badge has text. */}
        {unseen > 0 ? <NativeTabs.Trigger.Badge>{String(unseen)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}

export default function Layout() {
  return (
    <AppProviders>
      <Tabs />
      {/* After the tabs, so a tapped notification navigates once the navigator exists. */}
      <BarksWatcher />
    </AppProviders>
  )
}
