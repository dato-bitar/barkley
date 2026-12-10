import { Stack } from 'expo-router/stack'

import { color, font } from '@/features/ui/theme'

export default function ProfileLayout() {
  // Every Barkley page draws its own stage and back circle. Network is still the template's page,
  // so it keeps a plain system header.
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, gestureEnabled: true, headerShown: false }}>
      <Stack.Screen name="index" />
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
