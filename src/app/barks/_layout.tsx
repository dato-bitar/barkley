import { Stack } from 'expo-router/stack'

import { stackOptions } from '@/features/shell/ui/stack-options'

export default function AlertsLayout() {
  // The route path stays `/barks` so deep links and stored data keep working; the tab is called Alerts.
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" />
      {/* Opened by the gear in the top row. */}
      <Stack.Screen name="settings" />
    </Stack>
  )
}
