// The words and the order of the first launch: welcome, then alerts (only while they are off), then the wallet result.
import type { PushPermission } from '@/features/barkley/data-access/push-permission'

export type OnboardingStep = 'welcome' | 'alerts' | 'guard'

/** After the wallet: ask for alerts only while they are off. A permission that cannot be read is not asked for. */
export function stepAfterConnect(permission: PushPermission): OnboardingStep {
  return permission === 'denied' ? 'alerts' : 'guard'
}

/** The line under "I'm on guard.": how many tokens Barkley looked at, junk included. */
export function guardLine({ held, truncated }: { held: number; truncated: boolean }): string {
  if (held === 0) return 'Nothing in your wallet yet. I will watch what arrives.'
  if (truncated) return `I sniffed the first ${held} tokens in your wallet.`
  if (held === 1) return 'I sniffed the one token in your wallet.'
  return `I sniffed all ${held} tokens in your wallet.`
}
