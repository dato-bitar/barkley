// One wallet at a time, never a sum: the sheet behind the switch circle lists the accounts your wallet app
// authorized and the way to a different wallet app.
import { StyleSheet, View } from 'react-native'

import { useSelectAccount } from '@/features/barkley/data-access/use-select-account'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { AppText, BottomSheet, Icon, SheetBody, SheetHead, Tap } from '@/features/ui'
import { color, size, space, type as typeScale } from '@/features/ui/theme'

export function WalletSwitchSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const wallet = useSelectAccount(onClose)

  return (
    <BottomSheet onClose={onClose} open={open}>
      <SheetHead subtitle="Barkley guards one wallet at a time." title="Your wallets" />
      <SheetBody>
        <View style={styles.list}>
          {wallet.accounts.map((item) => (
            <Tap
              accessibilityLabel={`Use ${shortAddress(item.address)}`}
              key={item.address}
              onPress={() => wallet.select(item.address)}
            >
              <View style={styles.row}>
                <AppText numberOfLines={1} style={[typeScale.mono, styles.grow]}>
                  {item.label ?? shortAddress(item.address)}
                </AppText>
                {item.address === wallet.account?.address ? <Icon color={color.ink} name="check" size={20} /> : null}
              </View>
            </Tap>
          ))}
          <Tap accessibilityLabel="Use another wallet" onPress={wallet.connectOther}>
            <View style={styles.row}>
              <Icon color={color.ink} name="wallet" size={22} />
              <AppText variant="rowTitle">Use another wallet</AppText>
            </View>
          </Tap>
          {wallet.error ? (
            <AppText color={color.high} variant="caption">
              {wallet.error}
            </AppText>
          ) : null}
        </View>
      </SheetBody>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  list: { gap: space.xs },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: size.tap },
})
