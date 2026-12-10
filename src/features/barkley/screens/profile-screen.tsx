// Settings: who the wallet is, what Barkley has done so far, and the few things you can change.
// Opened from the side drawer, so it is a pushed page. Neutral stage, calm rows, no mascot (§4.9, §10).
import Constants from 'expo-constants'
import { type Href, useRouter } from 'expo-router'
import { View } from 'react-native'

import {
  setBarkPrefs,
  useBarkPrefs,
  useBarksInbox,
  useRecentChecks,
  useWatchlist,
} from '@/features/barkley/data-access/local-store'
import { ProfilePage, SwitchRow } from '@/features/barkley/screens/profile-page-shell'
import { ProfileWalletRows } from '@/features/barkley/screens/profile-wallet-rows'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { AppText, Chevron, KeyValueRow, KeyValueRows, Row, Rows, SectionHead } from '@/features/ui'
import { color, space } from '@/features/ui/theme'
import packageJson from '../../../../package.json'

export function ProfileScreen() {
  const router = useRouter()
  const prefs = useBarkPrefs()
  const recent = useRecentChecks()
  const watchlist = useWatchlist()
  const inbox = useBarksInbox()
  const appName = Constants.expoConfig?.name ?? 'Barkley'
  const go = (path: string) => router.push(path as Href)

  return (
    <ProfilePage back title="Settings">
      <ProfileWalletRows />

      <View style={{ gap: space.md }}>
        <SectionHead label="Barkley’s log" />
        <KeyValueRows>
          <KeyValueRow label="Tokens checked" value={String(recent.length)} />
          <KeyValueRow label="Favorites" value={String(watchlist.length)} />
          <KeyValueRow label="Warnings received" value={String(inbox.length)} />
        </KeyValueRows>
      </View>

      <View style={{ gap: space.md }}>
        <SectionHead label="Preferences" />
        <Rows dividerInset={0}>
          <Row
            onPress={() => go('/profile/notifications')}
            subtitle="What Barkley barks about"
            title="Notifications"
            trailing={<Chevron />}
          />
          <Row
            onPress={() => go('/profile/cluster')}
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

      <View style={{ gap: space.md }}>
        <SectionHead label="About" />
        <Rows dividerInset={0}>
          <Row
            onPress={() => go('/profile/how')}
            subtitle="The 11 checks behind every verdict"
            title="How Barkley checks"
            trailing={<Chevron />}
          />
          <Row
            onPress={() => go('/profile/privacy')}
            subtitle="What stays on this phone"
            title="Privacy"
            trailing={<Chevron />}
          />
        </Rows>
        <CoinGeckoCredit lead={null} />
        <AppText color={color.muted} variant="caption">
          {`${appName} ${packageJson.version}`}
        </AppText>
      </View>
    </ProfilePage>
  )
}
