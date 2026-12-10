import * as Linking from 'expo-linking'
import { Button } from 'heroui-native/button'
import { Spinner } from 'heroui-native/spinner'
import { Text, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { useTokenChart, useTokenReport } from '@/features/barkley/data-access/use-barkley-queries'
import { BarkleyFeatureReceipt } from '@/features/barkley/barkley-feature-receipt'
import { CoinGeckoAttribution } from '@/features/barkley/ui/attribution'
import { MarketStats } from '@/features/barkley/ui/market-stats'
import { PriceChart } from '@/features/barkley/ui/price-chart'
import { RiskVerdictCard } from '@/features/barkley/ui/risk-verdict-card'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { SignalList } from '@/features/barkley/ui/signal-list'
import { TokenAvatar } from '@/features/barkley/ui/token-avatar'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { formatError } from '@/features/wallet/util/format-error'

function TokenHeader({ report }: { report: RiskReport }) {
  return (
    <View className="flex-row items-center gap-3">
      <TokenAvatar imageUrl={report.imageUrl} size={48} symbol={report.symbol} />
      <View className="flex-1">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
          {report.name ?? 'Unknown token'}
        </Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {report.symbol ?? '?'} · {shortAddress(report.address)}
        </Text>
      </View>
    </View>
  )
}

function ReportBody({ report }: { report: RiskReport }) {
  const chart = useTokenChart(report.address, report.market.topPoolAddress)
  return (
    <>
      <TokenHeader report={report} />
      <RiskVerdictCard report={report} />
      <MarketStats market={report.market} />
      {chart.data ? <PriceChart points={chart.data} /> : null}
      <Text className="text-lg font-bold text-neutral-900 dark:text-white">Why</Text>
      <SignalList signals={report.signals} />
      <BarkleyFeatureReceipt report={report} />
      <View className="gap-2">
        <Button variant="ghost" onPress={() => void Linking.openURL(report.sources.geckoterminal)}>
          Check the raw data on GeckoTerminal
        </Button>
        {report.sources.coingecko ? (
          <Button variant="ghost" onPress={() => void Linking.openURL(report.sources.coingecko as string)}>
            Open on CoinGecko
          </Button>
        ) : null}
      </View>
      <CoinGeckoAttribution url={report.sources.coingecko ?? report.sources.geckoterminal} />
      <Text className="pb-6 text-center text-xs text-neutral-400">
        Not financial advice. Barkley reads public data and can be wrong.
      </Text>
    </>
  )
}

export function BarkleyFeatureReport({ mint }: { mint: string }) {
  const query = useTokenReport(mint)

  return (
    <ShellUiPage centered={!query.data}>
      {query.isPending ? (
        <View className="items-center gap-3">
          <Spinner />
          <Text className="text-neutral-500">Checking the token…</Text>
        </View>
      ) : query.error ? (
        <View className="items-center gap-3">
          <Text className="text-center text-base text-neutral-700 dark:text-neutral-200">{formatError(query.error)}</Text>
          <Button variant="outline" onPress={() => void query.refetch()}>
            Try again
          </Button>
        </View>
      ) : (
        <ReportBody report={query.data} />
      )}
    </ShellUiPage>
  )
}
