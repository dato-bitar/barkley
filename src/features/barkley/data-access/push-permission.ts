// May Barkley notify this phone? Nobody can say yet: `expo-notifications` is not in package.json, and
// the permission lives in the native module. So this answers "unknown", the card that offers to switch
// notifications on stays hidden, and the app never shows a state it cannot read.
//
// With the native rebuild (FRONTEND-BUILD.md, phase D) this becomes:
//   const { status } = await Notifications.getPermissionsAsync()
//   request: () => Notifications.requestPermissionsAsync()
// Nothing outside this file has to change.

export type PushPermission = 'granted' | 'denied' | 'unknown'

export interface PushPermissionState {
  /** Opens Android's own permission dialogue. Never called while the status is unknown. */
  request: () => void
  status: PushPermission
}

export function usePushPermission(): PushPermissionState {
  return { request: () => undefined, status: 'unknown' }
}
