// Settings: only what you can actually set, plus the two doors to what the app explains about itself.
// Opened from the side drawer, so it is a pushed page. No network row: the app talks to mainnet, full stop.
import Constants from 'expo-constants'
import { type Href, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { setBarkPrefs, useBarkPrefs } from '@/features/barkley/data-access/local-store'
import { Group, ProfilePage, SwitchRow } from '@/features/barkley/screens/profile-page-shell'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { AppText, Chevron, Row, Rows } from '@/features/ui'
import { color, space } from '@/features/ui/theme'
import packageJson from '../../../../package.json'

export function ProfileScreen() {
  const router = useRouter()
  const prefs = useBarkPrefs()
  const appName = Constants.expoConfig?.name ?? 'Barkley'
  const go = (path: string) => router.push(path as Href)

  return (
    <ProfilePage title="Settings">
      <Group head="Alerts">
        {/* The alert settings live on the Alerts tab; this row is only a second door to them. */}
        <Rows dividerInset={0}>
          <Row onPress={() => go('/barks/settings')} title="Alert settings" trailing={<Chevron />} />
        </Rows>
      </Group>

      <Group head="Clipboard">
        <SwitchRow
          label="Check copied addresses"
          note="When you copy a token address, Barkley offers to check it."
          onChange={(next) => setBarkPrefs({ clipboardCheck: next })}
          value={prefs.clipboardCheck}
        />
      </Group>

      <Group head="About">
        <Rows dividerInset={0}>
          <Row onPress={() => go('/how')} title="How Barkley checks" trailing={<Chevron />} />
          <Row onPress={() => go('/privacy')} title="Privacy" trailing={<Chevron />} />
        </Rows>
      </Group>

      <View style={styles.foot}>
        <AppText color={color.muted} variant="caption">
          {`${appName} ${packageJson.version}`}
        </AppText>
        <CoinGeckoCredit lead={null} />
      </View>
    </ProfilePage>
  )
}

const styles = StyleSheet.create({
  foot: { alignItems: 'center', gap: space.md },
})
