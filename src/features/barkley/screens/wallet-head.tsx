// The top of the Wallet tab: who you are, what the wallet is worth, and the circle that switches wallets.
// No label over the money, as banking and wallet apps do it; the number is the page's answer.
import { StatusBar } from 'expo-status-bar'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AccountButton } from '@/features/barkley/ui/account-button'
import { tokenCountText, usdExact } from '@/features/barkley/util/wallet-view'
import { AppText, GlassButton, Skeleton } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, size, space, type as typeScale } from '@/features/ui/theme'

/** The same top row as every other tab root: 44 high, 4 under the status bar. */
const TOP_ROW = size.buttonSmall
/** Grey bars while the numbers are still being fetched, in the shape of the numbers. */
const MONEY_SKELETON = { amount: '62%', count: '30%' }

export interface HeadAction {
  icon: IconName
  label: string
  onPress: () => void
}

export function WalletHead({
  action,
  count,
  onOpenDrawer,
  showMoney = true,
  total,
}: {
  /** The circle right of the money: switch wallet, or stop viewing someone else's. */
  action: HeadAction | null
  /** How many tokens the wallet holds, junk included. Null while it is being read. */
  count: number | null
  onOpenDrawer: () => void
  /** False when the wallet could not be read: then there is no true number to put here. */
  showMoney?: boolean
  /** Null while it is being read; then the money is a grey bar, not a zero. */
  total: number | null
}) {
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.head, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        <AccountButton onPaper onPress={onOpenDrawer} />
      </View>
      <View style={styles.money}>
        <View style={styles.amount}>
          {!showMoney ? null : total === null ? (
            <Skeleton height={typeScale.big.lineHeight} width={MONEY_SKELETON.amount} />
          ) : (
            <AppText numberOfLines={1} variant="big">
              {usdExact(total)}
            </AppText>
          )}
          {!showMoney ? null : count === null ? (
            <Skeleton height={typeScale.caption.lineHeight} width={MONEY_SKELETON.count} />
          ) : (
            <AppText color={color.muted} variant="caption">
              {tokenCountText(count)}
            </AppText>
          )}
        </View>
        {action ? <GlassButton icon={action.icon} label={action.label} onPress={action.onPress} surface /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  amount: { flex: 1, gap: 2, minWidth: 0 },
  head: { paddingHorizontal: space.page },
  money: { alignItems: 'center', flexDirection: 'row', gap: space.md, marginTop: space.page },
  top: { height: TOP_ROW, justifyContent: 'center', marginTop: space.xs },
})
