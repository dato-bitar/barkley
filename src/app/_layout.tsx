import '../global.css'

import { type BottomTabBarProps, Tabs } from 'expo-router/js-tabs'

import { useUnreadBarkCount } from '@/features/barkley/data-access/local-store'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { Dock } from '@/features/ui/dock'
import { color } from '@/features/ui/theme'

/** The dock with the unread barks on the Barks tab. */
function DockWithBadges(props: BottomTabBarProps) {
  const unread = useUnreadBarkCount()
  return <Dock {...props} badges={{ barks: unread }} />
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
        <Tabs.Screen name="barks" options={{ title: 'Barks' }} />
        {/* Opened from the side drawer as Settings, never as a tab. */}
        <Tabs.Screen name="profile" options={{ href: null }} />
        {/* Template developer tools stay reachable by URL but are not part of the product. */}
        <Tabs.Screen name="tools" options={{ href: null }} />
      </Tabs>
    </AppProviders>
  )
}
