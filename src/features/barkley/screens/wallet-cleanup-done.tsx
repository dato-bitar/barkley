// Clean up, finished: Barkley wags, two sentences say what happened, and the explorer link proves it.
// When only part went through he looks doubtful and the screen says exactly which part, never "All clean".
// A whole screen, not a sheet: the wallet page behind it is out of date until it is read again.
import * as Linking from 'expo-linking'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { CleanupResult } from '@/features/barkley/data-access/use-wallet-actions'
import { isWalletCancelled, walletActionErrorText } from '@/features/barkley/util/wallet-errors'
import { cleanupDoneText, cleanupSkippedText, solBackDoneText } from '@/features/barkley/util/wallet-view'
import { AppText, Barkley, Button, Tap } from '@/features/ui'
import { color, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** Measured from the design: he is the biggest thing on the screen. */
const DOG_HEIGHT = 230

/** What stopped the rest, in one sentence. Closing the wallet early is a choice, not an error. */
function failureText(failure: unknown): string {
  if (isWalletCancelled(failure)) return 'You closed the wallet before the rest. The rest was not changed.'
  return walletActionErrorText(failure) ?? formatError(failure)
}

export function WalletCleanupDone({
  onClose,
  owner,
  result,
}: {
  onClose: () => void
  owner: string
  result: CleanupResult
}) {
  const insets = useSafeAreaInsets()
  const partly = result.failure !== null || result.skipped > 0
  // One transaction links to itself; several are easiest to see together on the wallet's page.
  const proof =
    result.signatures.length === 1
      ? `https://solscan.io/tx/${result.signatures[0]}`
      : `https://solscan.io/account/${owner}`

  return (
    <View style={[styles.page, { paddingBottom: insets.bottom + space.group, paddingTop: insets.top + space.section }]}>
      <View style={styles.middle}>
        <Barkley height={DOG_HEIGHT} pose={partly ? 'skeptic' : 'wag'} />
        <AppText style={styles.centred} variant="name">
          {partly ? 'Partly done.' : 'Woof! All clean.'}
        </AppText>
        <AppText color={color.muted} style={styles.centred} variant="caption">
          {cleanupDoneText(result.burned, result.emptyClosed)}
        </AppText>
        <AppText style={styles.centred} variant="rowTitle">
          {solBackDoneText(result.solBack, result.solBackExact)}
        </AppText>
        {/* What the chain refused is named here, never silently left out. */}
        {result.skipped > 0 ? (
          <AppText color={color.muted} style={styles.centred} variant="caption">
            {cleanupSkippedText(result.skipped)}
          </AppText>
        ) : null}
        {result.failure !== null ? (
          <AppText color={color.high} style={styles.centred} variant="caption">
            {failureText(result.failure)}
          </AppText>
        ) : null}
        <Tap
          accessibilityLabel="View on Solscan, opens solscan.io"
          accessibilityRole="link"
          onPress={() => void Linking.openURL(proof).catch(() => undefined)}
        >
          <AppText style={styles.link} variant="label">
            View on Solscan
          </AppText>
        </Tap>
      </View>
      <Button label="Done" onPress={onClose} />
    </View>
  )
}

const styles = StyleSheet.create({
  centred: { textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
  middle: { alignItems: 'center', flex: 1, gap: space.md, justifyContent: 'center' },
  page: { backgroundColor: color.paper, flex: 1, paddingHorizontal: space.page },
})
