// One push for every stack: the new page slides in from the right over the old one, which drifts a little left
// (react-native-screens' `ios_from_right`, Android only). Smoother than Android's default fade and zoom.
import type { Stack } from 'expo-router/stack'
import type { ComponentProps } from 'react'

import { color } from '@/features/ui/theme'

export const stackOptions = {
  animation: 'ios_from_right',
  contentStyle: { backgroundColor: color.paper },
  gestureEnabled: true,
  headerShown: false,
} satisfies ComponentProps<typeof Stack>['screenOptions']
