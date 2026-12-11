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

/** The permission right now, for a decision that cannot wait for the hook's next render. */
export async function readPushPermission(): Promise<PushPermission> {
  if (!notificationsSupported) return 'unknown'
  try {
    return (await Notifications.getPermissionsAsync()).granted ? 'granted' : 'denied'
  } catch {
    return 'unknown'
  }
}

/**
 * Android's dialogue, or the app's settings once Android no longer asks. Answers whether alerts may show now;
 * coming back from the settings is read again by `usePushPermission`.
 */
export async function requestPushPermission(): Promise<boolean> {
  if (!notificationsSupported) return false
  // Android shows the dialogue only once a channel exists.
  await prepareNotifications()
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) {
    await Linking.openSettings()
    return false
  }
  return (await Notifications.requestPermissionsAsync()).granted
}

export function usePushPermission(): PushPermissionState {
  const [status, setStatus] = useState<PushPermission>('unknown')

  // An unreadable permission stays "unknown", so the card that offers to switch it on stays away.
  const read = useCallback(() => {
    return Notifications.getPermissionsAsync()
      .then((result) => setStatus(result.granted ? 'granted' : 'denied'))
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
    void requestPushPermission().then(read, () => undefined)
  }, [read, status])

  return { request, status }
}
