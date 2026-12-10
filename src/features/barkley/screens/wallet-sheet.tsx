// The paper leaf of the Wallet tab: one switch, then rows. Worst first, spam last.
import { useState } from 'react'
import { View } from 'react-native'

import type { BatchItem, RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { useWatchlist } from '@/features/barkley/data-access/local-store'
import { MAX_HOLDINGS } from '@/features/barkley/data-access/use-wallet-holdings'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import {
  itemsAtVerdict,
  rowSubtitle,
  tokenValueUsd,
  verdictCounts,
  type WalletVerdict,
} from '@/features/barkley/util/wallet-summary'
import {
  AppText,
  Chip,
  Row,
  RowEnd,
  Rows,
  SectionHead,
  Segmented,
  Sheet,
  TokenAvatar,
  VerdictPill,
  verdictLook,
} from '@/features/ui'
import { color, size, space, VERDICT } from '@/features/ui/theme'

const LEVELS: readonly RiskLevel[] = ['high', 'medium', 'low']

function TokenRows({
  amounts,
  items,
  onOpen,
}: {
  amounts: ReadonlyMap<string, number>
  items: readonly BatchItem[]
  onOpen: (mint: string) => void
}) {
  const favorites = useWatchlist()

  return (
    <Rows>
      {items.map((item) => {
        const report = item.report
        const level: WalletVerdict = report?.risk ?? 'unknown'
        const look = verdictLook(level)
        const value = tokenValueUsd(amounts.get(item.mint), report)
        return (
          <Row
            accessibilityHint="Opens the full check"
            favorite={favorites.some((entry) => entry.mint === item.mint)}
            key={item.mint}
            leading={<TokenAvatar size={40} symbol={report?.symbol ?? undefined} uri={report?.imageUrl ?? undefined} />}
            onPress={() => onOpen(item.mint)}
            subtitle={rowSubtitle(item)}
            title={report?.symbol ?? report?.name ?? shortAddress(item.mint)}
            trailing={
              <RowEnd>
                <AppText variant="rowTitle">{formatUsdCompact(value)}</AppText>
                <VerdictPill level={level} />
              </RowEnd>
            }
            trailingLabel={`${look.label}, ${value === null ? 'value unknown' : formatUsdCompact(value)}`}
          />
        )
      })}
    </Rows>
  )
}

/** The first index with something in it, so the switch never opens on an empty list. */
function startIndex(worst: WalletVerdict, counts: ReturnType<typeof verdictCounts>): number {
  const at = LEVELS.indexOf(worst as RiskLevel)
  if (at >= 0) return at
  const first = LEVELS.findIndex((level) => counts[level] > 0)
  return first >= 0 ? first : 0
}

export function WalletSheet({
  amounts,
  holdingsTotal,
  items,
  onOpen,
  signedInLabel,
  worst,
}: {
  /** Balance per mint, so a row can say what it is worth. */
  amounts: ReadonlyMap<string, number>
  /** Everything the wallet holds, which can be more than the tokens we checked. */
  holdingsTotal: number
  items: readonly BatchItem[]
  onOpen: (mint: string) => void
  /** Shown once after a wallet proved it is yours. */
  signedInLabel?: string | null
  worst: WalletVerdict
}) {
  const counts = verdictCounts(items)
  const [index, setIndex] = useState(() => startIndex(worst, counts))
  const level = LEVELS[index] ?? 'high'
  const shown = itemsAtVerdict(items, level)
  const unknown = itemsAtVerdict(items, 'unknown')

  return (
    <Sheet barkley={{ pose: verdictLook(worst).pose, width: size.barkleyLean }}>
      <View style={{ gap: space.group, padding: space.page, paddingTop: space.section }}>
        {signedInLabel ? (
          <Chip background={color.surface} icon="sealCheck" label={signedInLabel} tint={color.ink} />
        ) : null}
        <Segmented
          index={index}
          items={LEVELS.map((item) => ({ count: counts[item], label: VERDICT[item].label.replace(' risk', '') }))}
          label="Risk level"
          onChange={setIndex}
        />

        {shown.length > 0 ? (
          <TokenRows amounts={amounts} items={shown} onOpen={onOpen} />
        ) : (
          <AppText color={color.muted} variant="body">
            {`No ${VERDICT[level].label} tokens in this wallet.`}
          </AppText>
        )}

        <View style={{ gap: space.xs }}>
          <AppText color={color.muted} variant="caption">
            Quick check. Tap a token for the full check.
          </AppText>
          {holdingsTotal > MAX_HOLDINGS ? (
            <AppText color={color.muted} variant="caption">
              {`Showing the first ${MAX_HOLDINGS} tokens`}
            </AppText>
          ) : null}
        </View>

        {unknown.length > 0 ? (
          <View style={{ gap: space.md }}>
            <SectionHead label="Barkley doesn’t know these" note={`${unknown.length}`} />
            <AppText color={color.muted} variant="caption">
              No CoinGecko data, so often spam airdrops.
            </AppText>
            <TokenRows amounts={amounts} items={unknown} onOpen={onOpen} />
          </View>
        ) : null}
      </View>
    </Sheet>
  )
}
