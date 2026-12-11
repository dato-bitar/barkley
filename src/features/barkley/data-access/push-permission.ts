// May Barkley notify this phone? Read from Android each time the app comes to the front, because the
// answer can change in the system settings while Barkley is in the background.
import * as Notifications from 'expo-notifications'
import { useCallback, useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'

import { notificationsSupported, prepareNotifications } from './notify'

/** `denied` means "off": refused, or not asked yet (Android 13 and later start without the permission). */
export type PushPermission = 'granted' | 'denied' | 'unknown'

export interface PushPermissionState {
  /** Opens Android's own permission dialogue, or the app's settings once Android no longer asks. */
  request: () => void
  status: PushPermission
}

export function usePushPermission(): PushPermissionState {
  const [status, setStatus] = useState<PushPermission>('unknown')
  const [canAsk, setCanAsk] = useState(true)

  // An unreadable permission stays "unknown", so the card that offers to switch it on stays away.
  const read = useCallback(() => {
    const apply = (result: Notifications.NotificationPermissionsStatus) => {
      setStatus(result.granted ? 'granted' : 'denied')
      setCanAsk(result.canAskAgain)
    }
    return Notifications.getPermissionsAsync()
      .then(apply)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!notificationsSupported) return
    void read()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read()
    })
    return () => subscription.remove()
  }, [read])

  const request = useCallback(() => {
    if (status === 'unknown') return
    if (!canAsk) {
      void Linking.openSettings()
      return
    }
    // Android shows the dialogue only once a channel exists.
    void prepareNotifications()
      .then(() => Notifications.requestPermissionsAsync())
      .then(read, () => undefined)
  }, [canAsk, read, status])

  return { request, status }
}
