// Alerts outside the Alerts tab: a check whenever the app comes to the front, the periodic background check,
// and a tapped notification opening its token. Rendered once at the root; it draws nothing.
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Notifications from 'expo-notifications'
import { type Href, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { barkTokenRoute } from '@/features/barkley/util/barks-view'

import { checkAndNotify, scheduleBackgroundChecks } from './barks-task'
import {
  getAlertsAsked,
  getBarksState,
  markBarkRead,
  setAlertsAsked,
  setWatchedOwner,
  useWatchlist,
  useWelcomeSeen,
} from './local-store'
import { alertFromNotification, notificationsSupported, prepareNotifications } from './notify'

/** A check younger than this is fresh enough when the app comes back to the front. */
const FRESH_MS = 5 * 60_000

async function askOnce(): Promise<void> {
  if (getAlertsAsked()) return
  const current = await Notifications.getPermissionsAsync()
  if (String(current.status) !== 'undetermined') return
  setAlertsAsked()
  await prepareNotifications()
  await Notifications.requestPermissionsAsync()
}

function isFresh(): boolean {
  const last = getBarksState().lastCheckedAt
  return !!last && Date.now() - Date.parse(last) < FRESH_MS
}

export function BarksWatcher() {
  const router = useRouter()
  const { account, store } = useMobileWallet()
  const address = account?.address ?? null
  const watchCount = useWatchlist().length
  const welcomeSeen = useWelcomeSeen()

  // The wallet comes from the stored authorization, never from `account` alone: right after launch
  // `account` is still empty, and a check without the wallet would make every token look new next time.
  useEffect(() => {
    if (!notificationsSupported) return
    let active = true
    const syncAndCheck = async () => {
      const auth = await store.fetch()
      if (!active) return
      setWatchedOwner(auth?.selectedAccount.address ?? null)
      if (!isFresh()) await checkAndNotify()
    }
    // A failed check stays quiet here: the Alerts tab says so when it is opened.
    const run = () => void syncAndCheck().catch(() => undefined)
    run()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run()
    })
    return () => {
      active = false
      subscription.remove()
    }
  }, [address, store])

  useEffect(() => {
    if (!notificationsSupported) return
    void prepareNotifications().catch(() => undefined)
    void scheduleBackgroundChecks().catch(() => undefined)
  }, [])

  // Android 13 and later start without the permission. Barkley asks once, at the moment there is
  // something to guard (a wallet or a favorite); after a "no" only the card on the Alerts tab offers it.
  // During the first launch the onboarding asks in its own words, and a "Not now" there counts as asked.
  const guarding = welcomeSeen && (!!address || watchCount > 0)
  useEffect(() => {
    if (!notificationsSupported || !guarding) return
    void askOnce().catch(() => undefined)
  }, [guarding])

  // A tapped notification opens its token and counts as read, from a cold start too.
  useEffect(() => {
    if (!notificationsSupported) return
    const open = (notification: Notifications.Notification) => {
      const alert = alertFromNotification(notification)
      if (!alert) return
      markBarkRead(alert.id)
      const route = barkTokenRoute(alert.url, alert.mint)
      if (route) router.push(route as Href)
    }
    // A cold start waits one turn, so the tabs have mounted before the push.
    const last = Notifications.getLastNotificationResponse()
    const timer = last
      ? setTimeout(() => {
          Notifications.clearLastNotificationResponse()
          open(last.notification)
        }, 0)
      : undefined
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      Notifications.clearLastNotificationResponse()
      open(response.notification)
    })
    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [router])

  return null
}
