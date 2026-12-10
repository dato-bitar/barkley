// The wallet on the start page: a rough overview (sentence and bar) plus what got worse since you last looked.
// The full list lives on the wallet page; this block only answers "do I need to do something?".
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { type Href, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { markBarkRead, useBarksInbox } from '@/features/barkley/data-access/local-store'
import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { alertSubtitle, walletAlerts, walletHeadline } from '@/features/barkley/util/home-view'
import { verdictCounts } from '@/features/barkley/util/wallet-summary'
import {
  AppText,
  Button,
  Chevron,
  DataBar,
  IconCircle,
  Row,
  Rows,
  SkeletonRows,
  TokenAvatar,
  VerdictPill,
} from '@/features/ui'
import { color, space, VERDICT } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

function ConnectRow() {
  const router = useRouter()
  return (
    <Rows>
      <Row
        leading={<IconCircle icon="wallet" />}
        onPress={() => router.push('/wallet' as Href)}
        subtitle="See what you hold and who can move it."
        title="Connect wallet"
        trailing={<Chevron />}
      />
    </Rows>
  )
}

function Alerts({ heldMints, reports }: { heldMints: string[]; reports: Map<string, RiskReport> }) {
  const router = useRouter()
  const inbox = useBarksInbox()
  const alerts = walletAlerts(inbox, heldMints)
  if (alerts.length === 0) return null
  return (
    <Rows>
      {alerts.map((item) => {
        const report = reports.get(item.mint)
        // No report means no verdict: the warning speaks for itself, no invented pill.
        const risk = report?.risk ?? null
        return (
          <Row
            key={item.id}
            leading={<TokenAvatar size={40} symbol={report?.symbol ?? undefined} uri={report?.imageUrl ?? undefined} />}
            onPress={() => {
              markBarkRead(item.id)
              router.push(`/token/${item.mint}` as Href)
            }}
            subtitle={alertSubtitle(item)}
            title={report?.symbol ?? report?.name ?? shortAddress(item.mint)}
            trailing={risk ? <VerdictPill level={risk} /> : undefined}
            trailingLabel={risk ? VERDICT[risk].label : undefined}
          />
        )
      })}
    </Rows>
  )
}

function Holdings({ owner }: { owner: Address }) {
  const router = useRouter()
  const holdings = useWalletHoldings(owner)
  const mints = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS).map((holding) => holding.mint)
  const batch = useTokenReports(mints)

  if (holdings.isPending || (mints.length > 0 && batch.isPending)) return <SkeletonRows count={2} />
  const error = holdings.error ?? batch.error
  if (error) {
    return (
      <Rows>
        <Row
          onPress={() => {
            void holdings.refetch()
            void batch.refetch()
          }}
          subtitle={formatError(error)}
          title="Your wallet could not load"
          trailing={<AppText variant="label">Try again</AppText>}
        />
      </Rows>
    )
  }

  const items = batch.data ?? []
  const counts = verdictCounts(items)
  const headline = walletHeadline({
    high: counts.high,
    low: counts.low,
    medium: counts.medium,
    total: mints.length,
    unknown: mints.length - counts.high - counts.medium - counts.low,
  })
  const reports = new Map(items.flatMap((item) => (item.report ? [[item.mint, item.report] as const] : [])))

  return (
    <View style={styles.block}>
      <View style={styles.headline}>
        {headline.big ? <AppText variant="big">{headline.big}</AppText> : null}
        <AppText style={styles.headlineText} variant="body">
          {headline.text}
        </AppText>
      </View>
      {mints.length > 0 ? (
        <DataBar
          segments={[
            { color: color.dataHigh, key: 'high', value: counts.high },
            { color: color.dataMid, key: 'medium', value: counts.medium },
            { color: color.dataLow, key: 'low', value: counts.low },
            { color: color.surface, key: 'unknown', value: counts.unknown },
          ]}
        />
      ) : null}
      <Alerts heldMints={mints} reports={reports} />
      <Button label="Open wallet" onPress={() => router.push('/wallet' as Href)} variant="text" />
    </View>
  )
}

export function HomeWallet() {
  const { account } = useMobileWallet()
  return account ? <Holdings owner={account.address} /> : <ConnectRow />
}

const styles = StyleSheet.create({
  block: { gap: space.md },
  headline: { alignItems: 'baseline', flexDirection: 'row', gap: space.md },
  headlineText: { flex: 1 },
})
