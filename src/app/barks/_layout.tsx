import { Stack } from 'expo-router/stack'

import { color } from '@/features/ui/theme'

export default function BarksLayout() {
  return <Stack screenOptions={{ contentStyle: { backgroundColor: color.paper }, headerShown: false }} />
}
