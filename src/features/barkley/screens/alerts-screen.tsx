// Alerts (the third tab): what Barkley noticed while nobody was looking, newest day first. Everything on
// the off-white paper, no coloured stage and no title — the tab bar says where you are, and the first thing on
// screen is the content (barks_art.py, steps 1 to 3). Colour goes only on what really barks.
import { type Href, useIsFocused, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type BarksCheckInput, currentMintLimit, runBarksCheck } from '@/features/barkley/data-access/barks'
import {
  type InboxBark,
  markBarkRead,
  markBarksSeen,
  useBarksInbox,
  useBarksState,
  useWatchlist,
} from '@/features/barkley/data-access/local-store'
import { usePushPermission } from '@/features/barkley/data-access/push-permission'
import { useTokenFaces } from '@/features/barkley/data-access/token-faces'
import { AlertsList } from '@/features/barkley/screens/alerts-list'
import { SideDrawer } from '@/features/barkley/screens/side-drawer'
import { ChoreRow } from '@/features/barkley/screens/wallet-chores'
import { useGuardSignIn } from '@/features/barkley/screens/wallet-session'
import { AccountButton } from '@/features/barkley/ui/account-button'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { alertsFootText, groupAlertsByDay } from '@/features/barkley/util/alerts-view'
import { capMints } from '@/features/barkley/util/barks-logic'
import { barkTokenRoute } from '@/features/barkley/util/barks-view'
import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'
import { AppText, Barkley, Button, GlassButton, PullPart, PullScroll, SkeletonSection } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space } from '@/features/ui/theme'

/** Barkley's two sizes on this page, measured from the design (alerts_states.py). */
const SLEEP_HEIGHT = 120
const READY_HEIGHT = 170

const CHECK_FAILED = 'Could not check right now. Pull down to try again.'

/**
 * One check with the screen's two flags around it. Outside the component so the pull and the first open
 * share it without a memo: a failed check never empties the list, it only adds a line above the foot.
 */
function runCheck(
  input: BarksCheckInput,
  setChecking: (busy: boolean) => void,
  setFailed: (failed: boolean) => void,
): void {
  setChecking(true)
  runBarksCheck(input)
    .then(() => setFailed(false))
    .catch(() => setFailed(true))
    .finally(() => setChecking(false))
}

/** Who you are and the way to the alert settings: the same 44 row every tab root starts with. */
function AlertsHead({ onOpenDrawer, onOpenSettings }: { onOpenDrawer: () => void; onOpenSettings: () => void }) {
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.head, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        <AccountButton onPaper onPress={onOpenDrawer} />
        <GlassButton icon="gear" label="Alert settings" onPress={onOpenSettings} surface />
      </View>
    </View>
  )
}

/** Barkley, one sentence big and the explanation below, centred in the room between the row and the foot. */
function Middle({
  action,
  height,
  pose,
  text,
  title,
}: {
  action?: ReactNode
  height: number
  pose: 'ready' | 'sleep'
  text: string
  title: string
}) {
  return (
    <View style={styles.middle}>
      <Barkley height={height} pose={pose} />
      <AppText style={styles.title} variant="name">
        {title}
      </AppText>
      <AppText color={color.muted} style={styles.middleText} variant="body">
        {text}
      </AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  )
}

export function AlertsScreen({
  /** Reads the wallet again after `walletFailed`. */
  onRetryWallet,
  /**
   * The wallet's tokens could not be read. No check runs then: one without them would tell the server
   * every token left the wallet, and the next good check would bark "new token" for each of them.
   */
  walletFailed = false,
  /** True while the wallet's tokens are still being read: then "nothing to watch" is not yet true. */
  walletLoading = false,
  /**
   * Mints the connected wallet holds. The wallet screen owns that list, so this screen takes it as a
   * parameter instead of reaching for the wallet itself.
   */
  walletMints = [],
}: {
  onRetryWallet?: () => void
  walletFailed?: boolean
  walletLoading?: boolean
  walletMints?: readonly string[]
}) {
  const router = useRouter()
  const focused = useIsFocused()
  const inbox = useBarksInbox()
  const watchlist = useWatchlist()
  const barksState = useBarksState()
  const push = usePushPermission()
  const { account, signIn } = useGuardSignIn()
  const [drawer, setDrawer] = useState(false)
  const [checking, setChecking] = useState(false)
  const [failed, setFailed] = useState(false)

  const watchlistMints = watchlist.map((item) => item.mint)
  // Exactly what a check sends to the server, so the foot cannot promise more than Barkley watches.
  const watchMints = capMints(walletMints, watchlistMints, currentMintLimit()).mints
  const watching = watchMints.length

  const check = () => {
    if (walletFailed) {
      setFailed(true)
      onRetryWallet?.()
      return
    }
    runCheck({ walletMints, watchlistMints }, setChecking, setFailed)
  }

  // One check when the tab is first opened, so "Checked 2 min ago" is true; after that only pulling down.
  // The ref keeps it at one: the mint lists are new arrays on every render, so the effect itself runs often.
  const checkedOnce = useRef(false)
  useEffect(() => {
    if (checkedOnce.current || walletLoading || walletFailed || watchMints.length === 0) return
    checkedOnce.current = true
    runCheck({ walletMints, watchlistMints }, setChecking, setFailed)
  }, [walletFailed, walletLoading, walletMints, watchMints, watchlistMints])

  // Opening the tab answers the badge on the tab; each row keeps its own unread mark until it is opened.
  useEffect(() => {
    if (focused) markBarksSeen(inbox.map((bark) => bark.id))
  }, [focused, inbox])

  function open(bark: InboxBark) {
    markBarkRead(bark.id)
    const route = barkTokenRoute(bark.url, bark.mint)
    if (route) router.push(route as Href)
  }

  const empty = inbox.length === 0
  const loading = empty && (walletLoading || (checking && !barksState.lastCheckedAt))
  const nothingToWatch = empty && !loading && watching === 0
  // Never a made-up state: while the permission cannot be read (in the browser, say) the card stays away.
  const notice = push.status === 'denied'
  const days = groupAlertsByDay(inbox)
  const faces = useTokenFaces(inbox.map((bark) => bark.mint))
  // 32 under the row, measured from the first thing you see: a card has no slack, a day's head has.
  const firstSlack = notice || loading || empty ? 0 : inkInset('head').above

  return (
    <View style={styles.page}>
      <PullScroll
        contentContainerStyle={{ flexGrow: 1, paddingBottom: space.section }}
        onRefresh={check}
        refreshing={checking}
        style={styles.page}
      >
        <AlertsHead
          onOpenDrawer={() => setDrawer(true)}
          onOpenSettings={() => router.push('/barks/settings' as Href)}
        />

        <View style={[styles.body, { paddingTop: visibleGap(space.section, 0, firstSlack) }]}>
          {notice ? (
            <PullPart order={1} style={styles.notice}>
              <ChoreRow
                background={color.surface}
                button={{ label: 'Turn on', onPress: push.request }}
                icon="bellSlash"
                iconTint={color.ink}
                note="So I can only bark in the app."
                title="Notifications are off"
              />
            </PullPart>
          ) : null}

          {/* The content takes the room that is left, so the foot sits above the tab bar in every state. */}
          <PullPart order={2} style={styles.content}>
            {nothingToWatch ? (
              <Middle
                action={
                  <>
                    {account ? null : (
                      <Button label="Connect wallet" loading={signIn.isPending} onPress={() => signIn.mutate()} />
                    )}
                    <Button label="Check a token" onPress={() => router.navigate('/' as Href)} variant="text" />
                    {signIn.error ? (
                      <AppText color={color.muted} style={styles.centred} variant="caption">
                        {walletConnectErrorText(signIn.error)}
                      </AppText>
                    ) : null}
                  </>
                }
                height={READY_HEIGHT}
                pose="ready"
                text="Connect a wallet or star a token. Then I can watch it."
                title="Nothing to watch yet."
              />
            ) : loading ? (
              <SkeletonSection rows={3} />
            ) : empty ? (
              <Middle height={SLEEP_HEIGHT} pose="sleep" text="I’ll bark if something happens." title="All quiet." />
            ) : (
              <AlertsList days={days} faces={faces} onOpen={open} />
            )}
          </PullPart>

          <PullPart order={3} style={styles.foot}>
            {failed ? (
              <AppText color={color.muted} style={styles.centred} variant="caption">
                {CHECK_FAILED}
              </AppText>
            ) : null}
            {nothingToWatch ? null : (
              <AppText color={color.muted} style={styles.centred} variant="caption">
                {alertsFootText({ checkedAt: barksState.lastCheckedAt, watching })}
              </AppText>
            )}
            <CoinGeckoCredit />
          </PullPart>
        </View>
      </PullScroll>

      <SideDrawer onClose={() => setDrawer(false)} open={drawer} />
    </View>
  )
}

const styles = StyleSheet.create({
  action: { alignSelf: 'stretch', gap: space.xs, marginTop: visibleGap(space.section, inkInset('body').below) },
  body: { flexGrow: 1, paddingHorizontal: space.page },
  centred: { textAlign: 'center' },
  content: { flexGrow: 1 },
  foot: { gap: space.xs, marginTop: space.section },
  head: { paddingHorizontal: space.page },
  middle: { alignItems: 'center', flexGrow: 1, justifyContent: 'center' },
  middleText: {
    marginTop: visibleGap(space.md, inkInset('name').below, inkInset('body').above),
    textAlign: 'center',
  },
  notice: { marginBottom: space.section },
  page: { backgroundColor: color.paper, flex: 1 },
  title: { marginTop: visibleGap(space.section, 0, inkInset('name').above), textAlign: 'center' },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    height: size.buttonSmall,
    justifyContent: 'space-between',
    marginTop: space.xs,
  },
})
