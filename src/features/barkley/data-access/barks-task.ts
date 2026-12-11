// The alert check while Barkley is closed: Android wakes the app about every 15 minutes (WorkManager's
// minimum, often later on a sleeping phone), the same check as on screen runs, and what it finds becomes a
// local notification. Defined at module level, because Android may start the app only to run this task.
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'

import { MAX_HOLDINGS } from './use-wallet-holdings'
import { barkleyApi, BarkleyApiError } from './barkley-api'
import { runBarksCheck } from './barks'
import { parseHoldings } from './holdings-parse'
import { getWatchedOwner, getWatchlist } from './local-store'
import { notificationsSupported, notifyBarks } from './notify'

export const BARKS_TASK = 'barkley-alerts-check'

/** Minutes between background checks; Android never runs one sooner than 15. */
const INTERVAL_MINUTES = 15

/**
 * The wallet's mints exactly as the Alerts tab sends them (first `MAX_HOLDINGS`, in the server's order).
 * A wallet that cannot be read throws: a check without it would tell the server every token left the
 * wallet, and the next good check would bark "new token" for all of them.
 */
async function walletMints(owner: string | null): Promise<string[]> {
  if (!owner) return []
  const holdings = parseHoldings(await barkleyApi.holdings(owner))
  if (!holdings) throw new BarkleyApiError('The server sent a wallet Barkley cannot read.', 0)
  return holdings.items.slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
}

/** One check over the stored wallet and the favorites, and a notification for every new alert. */
export async function checkAndNotify(): Promise<void> {
  const walletMintList = await walletMints(getWatchedOwner())
  const watchlistMints = getWatchlist().map((item) => item.mint)
  const { barks } = await runBarksCheck({ walletMints: walletMintList, watchlistMints })
  await notifyBarks(barks)
}

if (notificationsSupported) {
  TaskManager.defineTask(BARKS_TASK, async () => {
    try {
      await checkAndNotify()
      return BackgroundTask.BackgroundTaskResult.Success
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed
    }
  })
}

/** Asks Android for the periodic check once; a phone that restricts background work simply skips it. */
export async function scheduleBackgroundChecks(): Promise<void> {
  if (!notificationsSupported) return
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return
  if (await TaskManager.isTaskRegisteredAsync(BARKS_TASK)) return
  await BackgroundTask.registerTaskAsync(BARKS_TASK, { minimumInterval: INTERVAL_MINUTES })
}
