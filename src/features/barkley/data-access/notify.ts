// Local notifications for alerts (backend request 5, lite variant): no push server, the app itself shows
// what a check found. Android needs a channel before it shows anything, and before it can ask for permission.
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { Platform } from 'react-native'

import type { Bark } from './barkley-api'

const CHANNEL = 'alerts'

/** What a notification carries, so a tap can open the token and mark the alert as read. */
export interface AlertNotificationData {
  id: string
  mint: string
  url: string
}

export const notificationsSupported = Platform.OS === 'android' || Platform.OS === 'ios'

let prepared: Promise<void> | null = null

/** Once per app run: show alerts even while the app is open, and create the Android channel. */
export function prepareNotifications(): Promise<void> {
  if (!notificationsSupported) return Promise.resolve()
  prepared ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    })
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        description: 'When a token you hold or watch turns risky.',
        importance: AndroidImportance.HIGH,
        name: 'Alerts',
      })
    }
  })().catch((error: unknown) => {
    prepared = null
    throw error
  })
  return prepared
}

/** One notification per alert, shown now. Without permission Android drops them, and that is fine. */
export async function notifyBarks(barks: readonly Bark[]): Promise<void> {
  if (!notificationsSupported || barks.length === 0) return
  await prepareNotifications()
  // One failing alert must not silence the others; each is in the Alerts tab either way.
  await Promise.allSettled(
    barks.map((bark) => {
      const data: AlertNotificationData = { id: bark.id, mint: bark.mint, url: bark.url }
      return Notifications.scheduleNotificationAsync({
        content: { body: bark.body, data: { ...data }, title: bark.title },
        identifier: bark.id,
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
      })
    }),
  )
}

/** Reads the alert a tapped notification belongs to; anything else (or a malformed payload) is null. */
export function alertFromNotification(notification: Notifications.Notification): AlertNotificationData | null {
  const data = notification.request.content.data as Record<string, unknown> | null | undefined
  if (!data || typeof data.id !== 'string' || typeof data.mint !== 'string' || typeof data.url !== 'string') {
    return null
  }
  return { id: data.id, mint: data.mint, url: data.url }
}
