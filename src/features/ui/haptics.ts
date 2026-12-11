// Android's own touch feedback (View.performHapticFeedback): it follows the phone's "touch feedback"
// setting and needs no permission. Everywhere else it stays quiet.
import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'

function perform(type: Haptics.AndroidHaptics): void {
  if (Platform.OS !== 'android') return
  void Haptics.performAndroidHapticsAsync(type).catch(() => undefined)
}

export const haptic = {
  /** Every tap on something tappable: the short click Android's own keys give. */
  press: () => perform(Haptics.AndroidHaptics.Virtual_Key),
  /** A long press was recognised. */
  longPress: () => perform(Haptics.AndroidHaptics.Long_Press),
  /** A finger walking along the chart reaches the next point. */
  tick: () => perform(Haptics.AndroidHaptics.Clock_Tick),
  /** The scanner read a code it can open. */
  found: () => perform(Haptics.AndroidHaptics.Confirm),
  /** A verdict appears: you feel a warning before you read it. Medium stays still, it asks for a look. */
  verdict: (risk: RiskLevel) => {
    if (risk === 'high') perform(Haptics.AndroidHaptics.Reject)
    else if (risk === 'low') perform(Haptics.AndroidHaptics.Confirm)
  },
}
