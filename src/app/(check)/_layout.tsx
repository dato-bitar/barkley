import { Stack } from 'expo-router/stack'

import { color } from '@/features/ui/theme'

export default function CheckLayout() {
  // Every screen draws its own back button; the camera draws over the whole screen, header included.
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, gestureEnabled: true, headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" />
      <Stack.Screen name="radar" />
      <Stack.Screen name="favorites" />
      <Stack.Screen name="token/[mint]" />
      {/* Opened from the side drawer behind the avatar. */}
      <Stack.Screen name="settings" />
      <Stack.Screen name="how" />
      <Stack.Screen name="privacy" />
    </Stack>
  )
}
