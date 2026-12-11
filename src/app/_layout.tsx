import '../global.css'

import { type BottomTabBarProps, Tabs } from 'expo-router/js-tabs'

import { useUnseenBarkCount } from '@/features/barkley/data-access/local-store'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { Dock } from '@/features/ui/dock'
import { color } from '@/features/ui/theme'

/** The dock with a dot on Alerts for everything the tab has not shown yet. */
function DockWithBadges(props: BottomTabBarProps) {
  const unseen = useUnseenBarkCount()
  return <Dock {...props} badges={{ barks: unseen }} />
}

export default function Layout() {
  return (
    <AppProviders>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}
        tabBar={(props) => <DockWithBadges {...props} />}
      >
        <Tabs.Screen name="(check)" options={{ title: 'Check' }} />
        <Tabs.Screen name="wallet" options={{ title: 'Wallet' }} />
        {/* The route stays `barks`; what the user reads is "Alerts". */}
        <Tabs.Screen name="barks" options={{ title: 'Alerts' }} />
        {/* Template developer tools stay reachable by URL but are not part of the product. */}
        <Tabs.Screen name="tools" options={{ href: null }} />
      </Tabs>
    </AppProviders>
  )
}
