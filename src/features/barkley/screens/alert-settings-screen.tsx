// Alert settings: which alerts Barkley gives, how he checks, and the one button that forgets everything.
// Reached from the gear on the Alerts tab, which is the one place these settings live (DESIGN-PRINCIPLES 3).
import { StyleSheet, View } from 'react-native'

import {
  clearBarksInbox,
  clearRecentChecks,
  getWatchlist,
  removeFromWatchlist,
  setBarkPrefs,
  setBarksState,
  useBarkPrefs,
} from '@/features/barkley/data-access/local-store'
import { DangerAction, Group, ProfilePage, SwitchRow } from '@/features/barkley/screens/profile-page-shell'
import { AppText, Rows } from '@/features/ui'
import { color, space } from '@/features/ui/theme'

/** Everything the app remembers about this wallet, in one place, so "delete" really deletes. */
function deleteLocalData(): void {
  clearBarksInbox()
  setBarksState({ lastCheckedAt: null, snapshot: null })
  clearRecentChecks()
  for (const token of getWatchlist()) removeFromWatchlist(token.mint)
}

export function AlertSettingsScreen() {
  const prefs = useBarkPrefs()

  return (
    <ProfilePage title="Alert settings">
      {/* No head over the switches: the title already says what they are (DESIGN-PRINCIPLES 4). */}
      <Rows dividerInset={0}>
        <SwitchRow
          label="New tokens in my wallet"
          note="Something landed that you did not buy."
          onChange={(next) => setBarkPrefs({ newTokens: next })}
          value={prefs.newTokens}
        />
        <SwitchRow
          label="Rug alerts"
          note="The money in a trading pool drops fast."
          onChange={(next) => setBarkPrefs({ rugAlerts: next })}
          value={prefs.rugAlerts}
        />
        <SwitchRow
          label="Verdict changes"
          note="A token you own or starred moves to another risk level."
          onChange={(next) => setBarkPrefs({ verdictChanges: next })}
          value={prefs.verdictChanges}
        />
      </Rows>

      <Group head="How this works">
        {/* Honest words: there is no background task yet, so this says only what the app really does. */}
        <View style={styles.text}>
          <AppText variant="body">
            Barkley checks the tokens you hold and the ones you starred when you open the Alerts tab, and again whenever
            you pull the list down.
          </AppText>
          <AppText color={color.muted} variant="caption">
            Alerts show up in the Alerts tab. Phone notifications come with the next update.
          </AppText>
        </View>
      </Group>

      <Group head="Your data">
        <View style={styles.text}>
          <AppText variant="body">
            Recent checks, your favorites, your alerts and these settings live on this phone only.
          </AppText>
          <DangerAction
            confirmLabel="Delete everything"
            label="Delete my local data"
            onConfirm={deleteLocalData}
            question="This clears your favorites, recent checks and every alert on this phone. It cannot be undone."
          />
        </View>
      </Group>
    </ProfilePage>
  )
}

const styles = StyleSheet.create({
  text: { gap: space.md },
})
