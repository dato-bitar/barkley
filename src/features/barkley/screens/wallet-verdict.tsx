// One card, one verdict about the tokens that really hold money, and right under it which tokens those are.
// The card wears the colour of the worst verdict, so the junk in the wallet cannot paint the page red.
import { StyleSheet, View } from 'react-native'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { BarkleyCard } from '@/features/barkley/ui/barkley-card'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { cardLines, tokenReasonText, type WalletToken } from '@/features/barkley/util/wallet-view'
import { AppText, Row, Rows, TokenAvatar } from '@/features/ui'
import { color, VERDICT } from '@/features/ui/theme'

/** Measured from the design: the card, Barkley inside it, and how far his text stays clear of the bottom. */
const CARD_HEIGHT = 150
const DOG_HEIGHT = 190
const TEXT_BOTTOM = 40
const TEXT_LEFT = 22
/** The empty wallet's card: he lies down, so he is shorter and sits further in. */
const SLEEP = { height: 110, overhang: 0.62, top: 34 }

const LOOK: Record<RiskLevel, { background: string; ink: string }> = {
  high: { background: color.high, ink: color.white },
  low: { background: color.lowTint, ink: color.ink },
  medium: { background: color.midTint, ink: color.ink },
}

export function WalletVerdictCard({ count, level, total }: { count: number; level: RiskLevel; total: number }) {
  const look = LOOK[level]
  const lines = cardLines(level, count, total)

  return (
    <BarkleyCard
      background={look.background}
      dog={{ height: DOG_HEIGHT, pose: VERDICT[level].pose }}
      height={CARD_HEIGHT}
    >
      <View style={styles.text}>
        <AppText color={look.ink} variant="verdict">
          {lines.big}
        </AppText>
        <AppText color={look.ink} variant="rowTitle">
          {lines.small}
        </AppText>
      </View>
    </BarkleyCard>
  )
}

/** Nothing in the wallet to judge, or only airdrop junk. Grey, because that is not a verdict. */
export function WalletEmptyCard({ junkOnly = false }: { junkOnly?: boolean }) {
  return (
    <BarkleyCard background={color.surface} dog={{ ...SLEEP, pose: 'sleep' }} height={CARD_HEIGHT}>
      <View style={styles.text}>
        <AppText variant="name">{junkOnly ? 'No real tokens' : 'No tokens yet'}</AppText>
        <AppText color={color.muted} variant="caption">
          {junkOnly ? 'Only airdrop junk. Clean it up below.' : 'Nothing in this wallet on Solana mainnet.'}
        </AppText>
      </View>
    </BarkleyCard>
  )
}

/** The tokens the card speaks of: what it is, why, and the money you hold in it. */
export function WalletTokenRows({
  onOpen,
  tokens,
}: {
  onOpen: (mint: string) => void
  tokens: readonly WalletToken[]
}) {
  return (
    <Rows>
      {tokens.map((token) => {
        const report = token.item.report
        const value = formatUsdCompact(token.valueUsd)
        return (
          <Row
            accessibilityHint="Opens the full check"
            key={token.mint}
            leading={<TokenAvatar size={40} symbol={report?.symbol ?? undefined} uri={report?.imageUrl ?? undefined} />}
            onPress={() => onOpen(token.mint)}
            subtitle={tokenReasonText(token.item)}
            title={report?.symbol ?? report?.name ?? shortAddress(token.mint)}
            trailing={<AppText variant="rowTitle">{value}</AppText>}
            trailingLabel={`worth ${value}`}
          />
        )
      })}
    </Rows>
  )
}

const styles = StyleSheet.create({
  text: { flex: 1, justifyContent: 'flex-end', paddingBottom: TEXT_BOTTOM, paddingLeft: TEXT_LEFT },
})
