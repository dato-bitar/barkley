import { type Address, address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { type Href, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { Spinner } from 'heroui-native/spinner'
import { useState } from 'react'
import { Text, View } from 'react-native'

import type { BatchItem } from '@/features/barkley/data-access/barkley-api'
import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { CoinGeckoAttribution } from '@/features/barkley/ui/attribution'
import { RISK_STYLE, shortAddress } from '@/features/barkley/ui/risk-style'
import { TokenRow } from '@/features/barkley/ui/token-row'
import { isTokenAddress } from '@/features/barkley/util/parse-token-input'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

const RISK_ORDER = { high: 0, medium: 1, low: 2 } as const

function sortByRisk(items: BatchItem[]): BatchItem[] {
  return [...items].sort((a, b) => {
    const ra = a.report ? RISK_ORDER[a.report.risk] : 3
    const rb = b.report ? RISK_ORDER[b.report.risk] : 3
    return ra - rb
  })
}

function HoldingsSummary({ items }: { items: BatchItem[] }) {
  const high = items.filter((i) => i.report?.risk === 'high').length
  const medium = items.filter((i) => i.report?.risk === 'medium').length
  const color = high > 0 ? RISK_STYLE.high.color : medium > 0 ? RISK_STYLE.medium.color : RISK_STYLE.low.color
  const text =
    high > 0
      ? `${high} of your tokens show red flags.`
      : medium > 0
        ? `No red flags, but ${medium} tokens have warning signs.`
        : 'No red flags in the tokens we could check.'
  return (
    <Text className="text-lg font-bold" style={{ color }}>
      {text}
    </Text>
  )
}

function HoldingsReport({ owner }: { owner: Address }) {
  const router = useRouter()
  const holdings = useWalletHoldings(owner)
  const mints = (holdings.data ?? []).slice(0, MAX_HOLDINGS).map((h) => h.mint)
  const reports = useTokenReports(mints)

  if (holdings.isPending || (mints.length > 0 && reports.isPending)) {
    return (
      <View className="items-center gap-3 py-6">
        <Spinner />
        <Text className="text-neutral-500">Checking {mints.length || ''} tokens in {shortAddress(owner)}…</Text>
      </View>
    )
  }
  if (holdings.error) return <Text className="text-neutral-600 dark:text-neutral-300">{formatError(holdings.error)}</Text>
  if (mints.length === 0) {
    return <Text className="text-neutral-600 dark:text-neutral-300">This wallet holds no tokens on Solana mainnet.</Text>
  }
  if (reports.error) return <Text className="text-neutral-600 dark:text-neutral-300">{formatError(reports.error)}</Text>

  const items = sortByRisk(reports.data ?? [])
  return (
    <View className="gap-2">
      <HoldingsSummary items={items} />
      {(holdings.data?.length ?? 0) > MAX_HOLDINGS ? (
        <Text className="text-sm text-neutral-500">Showing the first {MAX_HOLDINGS} tokens.</Text>
      ) : null}
      {items.map((item) => (
        <TokenRow
          key={item.mint}
          badge={item.report ? { color: RISK_STYLE[item.report.risk].color, label: RISK_STYLE[item.report.risk].label } : undefined}
          imageUrl={item.report?.imageUrl ?? null}
          name={item.report?.name ?? shortAddress(item.mint)}
          onPress={() => router.push(`/wallet/token/${item.mint}` as Href)}
          subtitle={item.report ? item.report.summary : (item.error ?? 'No data')}
          symbol={item.report?.symbol ?? null}
        />
      ))}
    </View>
  )
}

export function BarkleyFeatureHoldings() {
  const wallet = useMobileWallet()
  const [manual, setManual] = useState('')
  const [owner, setOwner] = useState<Address | null>(null)
  const connected = wallet.account?.address ?? null
  const target = owner ?? connected

  return (
    <ShellUiPage>
      <ShellUiPageHeader
        description="Scam airdrops and rug pulls hide in your wallet. Check every token you hold in one tap."
        title="My tokens"
      />
      {!connected ? <WalletUiConnectButton connect={wallet.connect}>Connect wallet</WalletUiConnectButton> : null}
      <View className="gap-2">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">…or check any wallet address:</Text>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Input autoCapitalize="none" autoCorrect={false} onChangeText={setManual} placeholder="Wallet address" value={manual} />
          </View>
          <Button isDisabled={!isTokenAddress(manual.trim())} onPress={() => setOwner(address(manual.trim()))}>
            Check
          </Button>
        </View>
      </View>
      {target ? <HoldingsReport owner={target} /> : null}
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
