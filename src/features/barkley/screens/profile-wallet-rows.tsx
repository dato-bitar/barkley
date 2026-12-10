// The wallet part of the Profile page: rows, not a box. Name, address, balance, and one way out.
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { type Href, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { shortAddress } from '@/features/barkley/ui/risk-style'
import { DangerAction } from '@/features/barkley/screens/profile-page-shell'
import { AppText, Chevron, Chip, IconCircle, KeyValueRow, KeyValueRows, Row, Rows } from '@/features/ui'
import { color, space, type as typeScale } from '@/features/ui/theme'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { formatError } from '@/features/wallet/util/format-error'

const LAMPORTS_PER_SOL = 1_000_000_000n

/** "1.0245 SOL" — never a bare number (FRONTEND-PLAN §10). */
function formatSol(lamports: bigint): string {
  const whole = lamports / LAMPORTS_PER_SOL
  const fraction = lamports % LAMPORTS_PER_SOL
  if (fraction === 0n) return `${whole.toLocaleString('en-US')} SOL`
  const digits = fraction.toString().padStart(9, '0').replace(/0+$/, '')
  return `${whole.toLocaleString('en-US')}.${digits} SOL`
}

export function ProfileWalletRows() {
  const wallet = useMobileWallet()
  const account = wallet.account

  if (!account) {
    return <DisconnectedRows />
  }
  return <ConnectedRows address={account.address} disconnect={wallet.disconnect} label={account.label} />
}

function DisconnectedRows() {
  const router = useRouter()
  return (
    <Rows>
      <Row
        leading={<IconCircle icon="wallet" />}
        onPress={() => router.push('/wallet' as Href)}
        subtitle="Barkley guards every token in it"
        title="Connect wallet"
        trailing={<Chevron />}
      />
    </Rows>
  )
}

function ConnectedRows({
  address,
  disconnect,
  label,
}: {
  address: Address
  disconnect: () => Promise<void>
  label?: string
}) {
  const skrDomain = useGetPrimarySkrDomain(address)
  const seeker = useHasSeekerGenesisToken(address)
  const balance = useGetBalance(address)
  const [error, setError] = useState<string | null>(null)
  const lamports = balance.data?.value

  async function leave() {
    setError(null)
    try {
      await disconnect()
    } catch (problem: unknown) {
      setError(formatError(problem))
    }
  }

  return (
    <View style={styles.group}>
      <Rows>
        <Row
          leading={<IconCircle icon="wallet" />}
          subtitle={skrDomain.data ? 'Solana Seeker name' : undefined}
          title={skrDomain.data ?? label ?? 'Mobile wallet'}
          trailing={
            seeker.data ? <Chip background={color.surface} icon="sealCheck" label="Seeker verified" /> : undefined
          }
          trailingLabel={seeker.data ? 'Seeker verified' : undefined}
        />
      </Rows>
      <KeyValueRows>
        <KeyValueRow
          label="Address"
          value={
            <AppText color={color.ink} style={typeScale.mono}>
              {shortAddress(address)}
            </AppText>
          }
        />
        <KeyValueRow
          label="Balance"
          value={
            lamports === undefined
              ? balance.isError
                ? 'Could not load'
                : 'Loading…'
              : // A failed refetch keeps the old number, so say it is the last one we saw.
                `${formatSol(lamports)}${balance.isError ? ' (last known)' : ''}`
          }
        />
      </KeyValueRows>
      <DangerAction
        confirmLabel="Disconnect"
        label="Disconnect wallet"
        onConfirm={() => void leave()}
        question="Barkley stops guarding this wallet. Your tokens stay where they are."
      />
      {error ? (
        <AppText color={color.highInk} variant="caption">
          {error}
        </AppText>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: space.lg },
})
