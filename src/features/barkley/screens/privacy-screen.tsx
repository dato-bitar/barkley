// Privacy in four plain answers: what stays here, what Barkley never has, what leaves the phone, how to
// wipe it. No legalese, and the delete button keeps its one home in Alert settings (DESIGN-PRINCIPLES 3).
import { type Href, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { Group, ProfilePage } from '@/features/barkley/screens/profile-page-shell'
import { AppText, Chevron, Row, Rows } from '@/features/ui'
import { space } from '@/features/ui/theme'

export function PrivacyScreen() {
  const router = useRouter()

  return (
    <ProfilePage title="Privacy">
      <Group head="What stays on your phone">
        <AppText variant="body">
          Your recent checks, the tokens you starred, every alert Barkley gave you and your settings are stored on this
          phone and nowhere else. There is no account and no login.
        </AppText>
      </Group>

      <Group head="What Barkley never has">
        <AppText variant="body">
          Your keys, your seed phrase and your balance history. The app never asks for them and cannot read them: your
          wallet app keeps them.
        </AppText>
      </Group>

      <Group head="What leaves your phone">
        <AppText variant="body">
          To look a token up, Barkley sends its address to his own server, and the wallet address too when your wallet
          is connected. The server asks CoinGecko and passes the answer back. It stores neither address.
        </AppText>
      </Group>

      <Group head="Delete everything">
        <View style={styles.block}>
          <AppText variant="body">
            One button clears your recent checks, your favorites, your alerts and your settings. It sits in the alert
            settings and cannot be undone.
          </AppText>
          <Rows dividerInset={0}>
            <Row
              onPress={() => router.push('/barks/settings' as Href)}
              subtitle="Delete my local data"
              title="Alert settings"
              trailing={<Chevron />}
            />
          </Rows>
        </View>
      </Group>
    </ProfilePage>
  )
}

const styles = StyleSheet.create({
  block: { gap: space.md },
})
