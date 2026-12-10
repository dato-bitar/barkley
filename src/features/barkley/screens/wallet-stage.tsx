// The top of the Wallet tab: the stage wears the colour of the worst verdict in the wallet.
// Data first (who, how many, how much), Barkley comments in a bubble (FRONTEND-PLAN §10, Balance).
import type { Address } from '@solana/kit'
import { View } from 'react-native'

import type { BatchItem } from '@/features/barkley/data-access/barkley-api'
import type { Holding } from '@/features/barkley/data-access/use-wallet-holdings'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import {
  checkedCount,
  heldValueUsd,
  tokenCount,
  verdictCaption,
  verdictCounts,
  verdictHeadline,
  walletVoice,
  type WalletVerdict,
} from '@/features/barkley/util/wallet-summary'
import { AppText, Chip, GlassButton, Icon, Metrics, SpeechBubble, Stage, verdictLook } from '@/features/ui'
import { space } from '@/features/ui/theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const VERDICT_ICON = 28
/** Barkley's line stays beside him, never under him. */
const BUBBLE_WIDTH = 196

/**
 * The name the wallet picked on chain, with its Seeker badge — or the address, which always exists.
 * A `.skr` name the user typed wins, so the screen answers with the name they asked about.
 */
function WalletChip({ name: typed, owner }: { name?: string; owner: Address }) {
  const domain = useGetPrimarySkrDomain(owner)
  const seeker = useHasSeekerGenesisToken(owner)
  const name = typed ?? domain.data ?? null

  if (!name) return <Chip icon="wallet" label={shortAddress(owner)} />
  return <Chip icon="sealCheck" label={seeker.data ? `${name}, Seeker verified` : name} />
}

export function WalletStage({
  holdings,
  items,
  name,
  onRefresh,
  onStopViewing,
  owner,
  worst,
}: {
  holdings: readonly Holding[]
  items: readonly BatchItem[]
  /** The `.skr` name the user typed, if that is how this wallet got on screen. */
  name?: string
  onRefresh: () => void
  /** Set while a foreign wallet is on screen: the way back to your own.  */
  onStopViewing?: () => void
  owner: Address
  worst: WalletVerdict
}) {
  const look = verdictLook(worst)
  const fg = look.ink
  const counts = verdictCounts(items)
  const held = heldValueUsd(holdings, items)

  return (
    <Stage
      background={look.stage}
      bottomPad={space.section + space.section + space.lg}
      left={<WalletChip name={name} owner={owner} />}
      onDark={look.onDark}
      right={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {onStopViewing ? <GlassButton icon="close" label="Stop viewing this wallet" onPress={onStopViewing} /> : null}
          <GlassButton icon="refresh" label="Check again" onPress={onRefresh} />
        </View>
      }
    >
      <View style={{ gap: space.xs, marginTop: space.page }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: space.sm }}>
          <Icon color={fg} name={look.icon} size={VERDICT_ICON} />
          <AppText color={fg} variant="verdict">
            {verdictHeadline(worst, counts)}
          </AppText>
        </View>
        <AppText color={fg} style={{ opacity: 0.82 }} variant="body">
          {verdictCaption(worst)}
        </AppText>
      </View>

      <View style={{ marginTop: space.lg }}>
        <Metrics
          items={[
            { label: 'Held', value: formatUsdCompact(held) },
            { label: 'Tokens', value: String(tokenCount(counts)) },
            { label: 'Checked', value: String(checkedCount(items)) },
          ]}
          tint={fg}
        />
      </View>

      <View style={{ marginTop: space.lg, maxWidth: BUBBLE_WIDTH }}>
        <SpeechBubble text={walletVoice(worst, counts) ?? look.voice} />
      </View>

      {onStopViewing ? (
        <AppText color={fg} style={{ marginTop: space.md, opacity: 0.75 }} variant="caption">
          {`Viewing ${shortAddress(owner)}, read only`}
        </AppText>
      ) : null}
    </Stage>
  )
}
