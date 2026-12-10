// Who you are, top left on every tab root: the avatar, your name, and the door to the side drawer.
// Without a wallet it is the avatar alone, which still opens the drawer (DESIGN-PRINCIPLES 6).
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { StyleSheet, View } from 'react-native'

import { shortAddress } from '@/features/barkley/ui/risk-style'
import { AppText, Icon, Tap } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'

/** Measured from the design: 36 circle, its centre 58 from the top of the screen. */
const AVATAR = 36
const ICON = 18
/** A long `.skr` name must not push the switch button off the row. */
const MAX_WIDTH = 220

function AccountName({ address }: { address: Address }) {
  const skr = useGetPrimarySkrDomain(address)
  return (
    <AppText numberOfLines={1} style={styles.name} variant="rowTitle">
      {skr.data ?? shortAddress(address)}
    </AppText>
  )
}

export function AccountButton({ onPaper = false, onPress }: { onPaper?: boolean; onPress: () => void }) {
  const { account } = useMobileWallet()
  return (
    <Tap accessibilityLabel="Open menu: profile, favorites, settings, accounts" onPress={onPress}>
      <View style={styles.account}>
        <View style={[styles.avatar, onPaper ? styles.onPaper : styles.onColour]}>
          <Icon color={color.ink} name="user" size={ICON} />
        </View>
        {account ? <AccountName address={account.address} /> : null}
      </View>
    </Tap>
  )
}

const styles = StyleSheet.create({
  account: { alignItems: 'center', flexDirection: 'row', gap: space.sm, maxWidth: MAX_WIDTH },
  avatar: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: AVATAR,
    justifyContent: 'center',
    width: AVATAR,
  },
  name: { flexShrink: 1 },
  onColour: { backgroundColor: 'rgba(255,255,255,0.9)' },
  onPaper: { backgroundColor: color.surface },
})
