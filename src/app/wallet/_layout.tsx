import { Stack } from 'expo-router/stack'

import { color } from '@/features/ui/theme'

export default function WalletLayout() {
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, gestureEnabled: true, headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="tokens" />
      <Stack.Screen name="token/[mint]" />
    </Stack>
  )
}
