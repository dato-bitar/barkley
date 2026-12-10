// Privacy: what stays on the phone, what the server sees, and what the signature does (FRONTEND-PLAN §4.12).
import { StyleSheet, View } from 'react-native'

import { ProfilePage } from '@/features/barkley/screens/profile-page-shell'
import { AppText, SectionHead } from '@/features/ui'
import { color, space } from '@/features/ui/theme'

interface Point {
  text: string
  title: string
}

const ON_THIS_PHONE: readonly Point[] = [
  { text: 'The tokens you looked at and the verdict they got.', title: 'Recent checks' },
  { text: 'The tokens you starred, with their last verdict.', title: 'Favorites' },
  { text: 'Every bark Barkley has given you, until you delete them.', title: 'Alerts' },
  { text: 'Which alerts you want, the network, the clipboard question.', title: 'Settings' },
]

const NOT_STORED: readonly Point[] = [
  {
    text: 'Barkley has no account and no login. Nothing you do here is tied to a name, an email or a device id.',
    title: 'No profile',
  },
  {
    text: 'The app never asks for a seed phrase or a private key, and it cannot see one. Your wallet app keeps those.',
    title: 'No keys',
  },
  {
    text: 'No analytics, no advertising identifiers, no crash reporting that carries your data.',
    title: 'No tracking',
  },
]

export function PrivacyScreen() {
  return (
    <ProfilePage caption="What stays on this phone" title="Privacy">
      <View style={styles.group}>
        <AppText variant="body">
          Barkley keeps your history on your phone. The server in the middle only forwards questions to CoinGecko: it
          needs the token addresses you want checked, and for alerts the addresses your wallet holds. It does not store
          them.
        </AppText>
      </View>

      <View style={styles.group}>
        <SectionHead label="Stored on this phone only" />
        <View style={styles.list}>
          {ON_THIS_PHONE.map((point) => (
            <Entry key={point.title} point={point} />
          ))}
        </View>
        <AppText color={color.muted} variant="caption">
          Delete all of it under Notifications, “Delete my local data”.
        </AppText>
      </View>

      <View style={styles.group}>
        <SectionHead label="What Barkley never has" />
        <View style={styles.list}>
          {NOT_STORED.map((point) => (
            <Entry key={point.title} point={point} />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <SectionHead label="The signature" />
        <AppText variant="body">
          Connecting your wallet asks you to sign one message. That signature only proves the wallet is yours. It moves
          no tokens, it costs nothing, and it gives Barkley no permission to touch anything you own.
        </AppText>
        <AppText color={color.muted} variant="caption">
          Data by CoinGecko API. Not financial advice.
        </AppText>
      </View>
    </ProfilePage>
  )
}

function Entry({ point }: { point: Point }) {
  return (
    <View style={styles.entry}>
      <AppText variant="rowTitle">{point.title}</AppText>
      <AppText color={color.muted} variant="caption">
        {point.text}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  entry: { gap: space.xs },
  group: { gap: space.md },
  list: { gap: space.lg },
})
