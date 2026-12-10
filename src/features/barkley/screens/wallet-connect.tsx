// Nothing connected yet: one statement in the middle, one black button, and a way to look at any wallet.
import { type Address, address } from '@solana/kit'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useSkrLookup } from '@/features/barkley/screens/wallet-session'
import { SAMPLE_WALLET } from '@/features/barkley/util/wallet-sample'
import { skrLookupErrorText } from '@/features/barkley/util/wallet-errors'
import { parseWalletInput, walletInputHint } from '@/features/barkley/util/wallet-input'
import { AppText, BarkleyHead, Button, SearchField, Sheet, Stage } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'

export interface WalletTargetView {
  address: Address
  /** The `.skr` name the user typed, when that is how we got here. */
  name?: string
}

/** The address text is checked before it gets here, but a bad one must not throw. */
function toAddress(value: string): Address | null {
  try {
    return address(value)
  } catch {
    return null
  }
}

function Lookup({ onView }: { onView: (target: WalletTargetView) => void }) {
  const [input, setInput] = useState('')
  const lookup = useSkrLookup()
  const target = parseWalletInput(input)
  const hint = walletInputHint(input)

  function submit() {
    if (!target) return
    lookup.reset()
    if (target.kind === 'address') {
      const owner = toAddress(target.address)
      if (owner) onView({ address: owner })
      return
    }
    lookup.mutate(target.name, {
      onSuccess: (domain) => {
        if (domain) onView({ address: domain.owner, name: target.name })
      },
    })
  }

  const notFound = lookup.isSuccess && lookup.data === null && target?.kind === 'skr'
  const message = lookup.isPending
    ? 'Sniffing out that name…'
    : lookup.error
      ? skrLookupErrorText(lookup.error)
      : notFound
        ? `No wallet owns ${target.name} yet.`
        : hint

  return (
    <View style={{ gap: space.md }}>
      <SearchField
        onChangeText={(next) => {
          setInput(next)
          lookup.reset()
        }}
        onSubmit={submit}
        placeholder="…or check any wallet or .skr name"
        value={input}
      />
      {message ? (
        <AppText color={color.muted} variant="caption">
          {message}
        </AppText>
      ) : null}
      {target ? (
        <Button
          label={target.kind === 'skr' ? `Check ${target.name}` : 'Check this wallet'}
          loading={lookup.isPending}
          onPress={submit}
          variant="secondary"
        />
      ) : null}
      <Button label="Try a sample wallet" onPress={() => onView({ address: SAMPLE_WALLET })} variant="text" />
    </View>
  )
}

export function WalletConnect({
  connecting,
  error,
  onConnect,
  onView,
}: {
  connecting: boolean
  /** One friendly sentence, already written for the user. */
  error: string | null
  onConnect: () => void
  onView: (target: WalletTargetView) => void
}) {
  const insets = useSafeAreaInsets()

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: size.dock + space.page + insets.bottom + space.section }}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: color.paper }}
    >
      {/* The same build as every tab root: a title on the stage, the work on the sheet. */}
      <Stage background={color.surface} bottomPad={space.section + space.lg}>
        <AppText style={{ marginTop: space.md }} variant="title">
          Wallet
        </AppText>
      </Stage>
      <Sheet>
        <View style={styles.sheet}>
          <View style={styles.statement}>
            <BarkleyHead pose="ready" size={size.barkleyCircle} />
            <AppText style={styles.centered} variant="name">
              Guard your wallet
            </AppText>
            <AppText color={color.muted} style={styles.centered} variant="body">
              Connect your wallet and Barkley checks every token in it.
            </AppText>
          </View>

          <View style={{ gap: space.md }}>
            <Button
              accessibilityHint="Opens your wallet app to prove the wallet is yours. Nothing is paid and nothing moves."
              label="Connect wallet"
              loading={connecting}
              onPress={onConnect}
            />
            {error ? (
              <AppText color={color.muted} style={styles.centered} variant="caption">
                {error}
              </AppText>
            ) : null}
          </View>

          <Lookup onView={onView} />
        </View>
      </Sheet>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  sheet: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  statement: { alignItems: 'center', gap: space.lg },
})
