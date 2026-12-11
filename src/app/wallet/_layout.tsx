import { Stack } from 'expo-router/stack'

import { stackOptions } from '@/features/shell/ui/stack-options'

export default function WalletLayout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" />
      <Stack.Screen name="tokens" />
      <Stack.Screen name="token/[mint]" />
    </Stack>
  )
}
