import { useLocalSearchParams } from 'expo-router'

import { ReportScreen } from '@/features/barkley/screens/report-screen'

export default function TokenCheck() {
  // A route param can arrive repeated (`?mint=a&mint=b`) or not at all; the screen checks what it gets.
  const { mint } = useLocalSearchParams<{ mint?: string | string[] }>()
  return <ReportScreen mint={Array.isArray(mint) ? mint[0] : mint} />
}
