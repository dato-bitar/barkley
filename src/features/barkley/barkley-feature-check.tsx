import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import { type Href, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { Spinner } from 'heroui-native/spinner'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'

import { useTokenSearch } from '@/features/barkley/data-access/use-barkley-queries'
import { CoinGeckoAttribution } from '@/features/barkley/ui/attribution'
import { formatUsdCompact, shortAddress } from '@/features/barkley/ui/risk-style'
import { TokenRow } from '@/features/barkley/ui/token-row'
import { parseTokenInput } from '@/features/barkley/util/parse-token-input'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'
import { formatError } from '@/features/wallet/util/format-error'

const EXAMPLES = [
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
]

function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

export function BarkleyFeatureCheck() {
  const router = useRouter()
  const [input, setInput] = useState('')
  const mint = parseTokenInput(input)
  const searchTerm = useDebounced(mint ? '' : input, 350)
  const search = useTokenSearch(searchTerm)
  const open = (address: string) => router.push(`/token/${address}` as Href)

  async function paste() {
    const text = await Clipboard.getStringAsync()
    const pasted = parseTokenInput(text)
    if (pasted) open(pasted)
    else setInput(text)
  }

  return (
    <ShellUiPage>
      <ShellUiPageHeader
        description="Paste or scan a token before you buy it. You get a plain-language verdict in seconds."
        title="Check a token"
      />
      <Input
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={setInput}
        placeholder="Token name, symbol, address or link"
        value={input}
      />
      <View className="flex-row gap-2">
        <Button className="flex-1" onPress={() => router.push('/scan' as Href)}>
          <Ionicons color="white" name="qr-code-outline" size={18} />
          <Button.Label>Scan QR</Button.Label>
        </Button>
        <Button className="flex-1" variant="outline" onPress={() => void paste()}>
          <Ionicons color="#208AEF" name="clipboard-outline" size={18} />
          <Button.Label>Paste</Button.Label>
        </Button>
      </View>

      {mint ? (
        <TokenRow imageUrl={null} name="Check this address" onPress={() => open(mint)} subtitle={shortAddress(mint)} symbol="?" />
      ) : null}

      {search.isFetching ? <Spinner /> : null}
      {search.error ? <Text className="text-neutral-600 dark:text-neutral-300">{formatError(search.error)}</Text> : null}
      {search.data?.length === 0 ? (
        <Text className="text-neutral-600 dark:text-neutral-300">No Solana token found for “{searchTerm}”.</Text>
      ) : null}
      {search.data?.map((hit) => (
        <TokenRow
          key={hit.address}
          imageUrl={hit.imageUrl}
          name={hit.name}
          onPress={() => open(hit.address)}
          subtitle={`${hit.symbol ?? '?'} · ${hit.poolName} · ${formatUsdCompact(hit.liquidityUsd)} liquidity`}
          symbol={hit.symbol}
        />
      ))}

      {!input ? (
        <View className="gap-2">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">Try one:</Text>
          <View className="flex-row gap-2">
            {EXAMPLES.map((example) => (
              <Button key={example.mint} size="sm" variant="secondary" onPress={() => open(example.mint)}>
                {example.label}
              </Button>
            ))}
          </View>
        </View>
      ) : null}
      <CoinGeckoAttribution />
    </ShellUiPage>
  )
}
