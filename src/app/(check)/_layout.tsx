import { Stack } from 'expo-router/stack'

import { color, font } from '@/features/ui/theme'

export default function CheckLayout() {
  // Screens draw their own stage and back button; only the camera keeps a system header.
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, gestureEnabled: true, headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" options={{ headerShown: true, title: 'Scan a QR code' }} />
      <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
      <Stack.Screen name="radar" />
      <Stack.Screen name="favorites" />
      <Stack.Screen name="token/[mint]" />
      {/* Opened from the side drawer behind the avatar. */}
      <Stack.Screen name="settings" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="how" />
      <Stack.Screen name="privacy" />
      <Stack.Screen
        name="cluster"
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: color.surface },
          headerTintColor: color.ink,
          headerTitleStyle: { color: color.ink, fontFamily: font.display },
          title: 'Network',
        }}
      />
    </Stack>
  )
}
