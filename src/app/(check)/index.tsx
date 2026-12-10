import { Redirect } from 'expo-router'

import { useWelcomeSeen } from '@/features/barkley/data-access/local-store'
import { CheckScreen } from '@/features/barkley/screens/check-screen'

export default function Check() {
  // First launch only: the welcome page comes first. A Redirect in the start screen cannot loop
  // (an earlier gate in the root layout that read the navigation state re-rendered forever).
  if (!useWelcomeSeen()) return <Redirect href="/welcome" />
  return <CheckScreen />
}
