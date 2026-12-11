// Settings: only the few things you can change. Opened from the side drawer, so it is a pushed page.
// Wallet, How Barkley checks and Privacy have their own place in the drawer (DESIGN-PRINCIPLES 3).
import Constants from 'expo-constants'
import { type Href, useRouter } from 'expo-router'
import { View } from 'react-native'

import { setBarkPrefs, useBarkPrefs } from '@/features/barkley/data-access/local-store'
import { ProfilePage, SwitchRow } from '@/features/barkley/screens/profile-page-shell'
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
    <ProfilePage back title="Settings">
      <View style={{ gap: space.md }}>
        <Rows dividerInset={0}>
          {/* The alert settings belong to the Alerts tab; this row is only a second door to them. */}
          <Row
            onPress={() => go('/barks/settings')}
            subtitle="What Barkley barks about"
            title="Alerts"
            trailing={<Chevron />}
          />
          <Row
            onPress={() => go('/cluster')}
            subtitle="Which Solana network the app talks to"
            title="Network"
            trailing={<Chevron />}
          />
          <SwitchRow
            label="Check clipboard on open"
            note="Offers a check when you copied a token address"
            onChange={(next) => setBarkPrefs({ clipboardCheck: next })}
            value={prefs.clipboardCheck}
          />
        </Rows>
      </View>

      {/* Wallet, How Barkley checks and Privacy live in the side drawer; here only what you can set. */}
      <View style={{ gap: space.md }}>
        <CoinGeckoCredit lead={null} />
        <AppText color={color.muted} variant="caption">
          {`${appName} ${packageJson.version}`}
        </AppText>
      </View>
    </ProfilePage>
  )
}
