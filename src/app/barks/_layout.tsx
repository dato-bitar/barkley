import { Stack } from 'expo-router/stack'

import { color } from '@/features/ui/theme'

export default function AlertsLayout() {
  // The route path stays `/barks` so deep links and stored data keep working; the tab is called Alerts.
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, gestureEnabled: true, headerShown: false }}>
      <Stack.Screen name="index" />
      {/* Opened by the gear in the top row. */}
      <Stack.Screen name="settings" />
    </Stack>
  )
}
