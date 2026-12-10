import Ionicons from '@expo/vector-icons/Ionicons'
import { useMutation } from '@tanstack/react-query'
import { getExplorerUrl, useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Linking from 'expo-linking'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { RISK_STYLE, shortAddress } from '@/features/barkley/ui/risk-style'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { executeWalletSignAndSendTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { formatError } from '@/features/wallet/util/format-error'

function receiptText(report: RiskReport): string {
  return [
    'Barkley check',
    `Token: ${report.symbol ?? 'Unknown'} (${report.address})`,
    `Verdict: ${RISK_STYLE[report.risk].label}, score ${report.score}/100`,
    `Checked: ${report.generatedAt}`,
    'Data by CoinGecko API',
  ].join('\n')
}

function memoText(report: RiskReport): string {
  return `Barkley check | ${report.symbol ?? '?'} ${report.address} | ${report.risk} risk ${report.score}/100 | Data by CoinGecko API`
}

function ResultLine({ icon, text, onPress }: { icon: 'checkmark-circle' | 'close-circle'; text: string; onPress?: () => void }) {
  const color = icon === 'checkmark-circle' ? '#16A34A' : '#DC2626'
  return (
    <View className="flex-row items-start gap-2">
      <Ionicons color={color} name={icon} size={18} style={{ marginTop: 1 }} />
      <Text className={`flex-1 text-sm text-neutral-700 dark:text-neutral-200 ${onPress ? 'underline' : ''}`} onPress={onPress}>
        {text}
      </Text>
    </View>
  )
}

/** Lets the user sign a "I checked this token" receipt with their wallet, off-chain (free) or as an on-chain memo. */
export function BarkleyFeatureReceipt({ report }: { report: RiskReport }) {
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const sign = useMutation({ mutationFn: () => executeWalletSignMessage({ signMessages: wallet.signMessages, text: receiptText(report) }) })
  const publish = useMutation({
    mutationFn: () => {
      if (!wallet.account) throw new Error('Connect a wallet first.')
      return executeWalletSignAndSendTransaction({
        account: wallet.account,
        client,
        getTransactionSigner: wallet.getTransactionSigner,
        text: memoText(report),
      })
    },
  })

  const explorerUrl = publish.data
    ? getExplorerUrl({ network: { id: cluster.id, url: cluster.url }, path: `/tx/${publish.data}`, provider: 'solana' })
    : null

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="text-lg font-bold">Keep a signed receipt</Card.Title>
        <Card.Description>
          Sign this verdict with your wallet. It proves what you knew before you bought, and you can publish it on {cluster.label}.
        </Card.Description>
        {!wallet.account ? (
          <WalletUiConnectButton connect={wallet.connect}>Connect wallet to sign</WalletUiConnectButton>
        ) : (
          <View className="gap-2">
            <Button isDisabled={sign.isPending} onPress={() => sign.mutate()}>
              {sign.isPending ? 'Waiting for wallet…' : 'Sign receipt (free)'}
            </Button>
            <Button isDisabled={publish.isPending} variant="outline" onPress={() => publish.mutate()}>
              {publish.isPending ? 'Waiting for wallet…' : `Publish on ${cluster.label} (tiny fee)`}
            </Button>
          </View>
        )}
        {sign.data ? (
          <ResultLine icon="checkmark-circle" text={`Signed by ${shortAddress(String(wallet.account?.address ?? ''))}. Signature ${sign.data.slice(0, 16)}…`} />
        ) : null}
        {sign.error ? <ResultLine icon="close-circle" text={formatError(sign.error)} /> : null}
        {publish.data && explorerUrl ? (
          <ResultLine icon="checkmark-circle" text="Published on-chain. Open in explorer" onPress={() => void Linking.openURL(explorerUrl)} />
        ) : null}
        {publish.error ? <ResultLine icon="close-circle" text={formatError(publish.error)} /> : null}
      </Card.Body>
    </Card>
  )
}
