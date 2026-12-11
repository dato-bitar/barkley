// The first launch, step three: the wallet's first result, judged exactly as the start page judges it
// (home-view: airdrop junk left out). Same queries as the start page, so the page behind is ready too.
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTokenReports } from '@/features/barkley/data-access/use-barkley-queries'
import { MAX_HOLDINGS, useWalletHoldings } from '@/features/barkley/data-access/use-wallet-holdings'
import { StepPage, stepStyles } from '@/features/barkley/screens/onboarding-steps'
import { homeWallet } from '@/features/barkley/util/home-view'
import { guardLine } from '@/features/barkley/util/onboarding-view'
import { walletTokens } from '@/features/barkley/util/wallet-view'
import { AppText, Barkley, Button, DataBar, Skeleton } from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'

const DOG = 220
/** The skeleton's lines, measured to the sentence and the bar they stand in for. */
const SKELETON_LINE = 22
const SKELETON_BAR = 10
const SKELETON_LINE_WIDTH = '70%'

/** Under "I'm on guard.": the count while the wallet loads is a grey line, never a made-up number. */
function useGuardResult() {
  const { account } = useMobileWallet()
  const holdings = useWalletHoldings(account?.address ?? null)
  const held = (holdings.data?.items ?? []).slice(0, MAX_HOLDINGS)
  const mints = held.map((holding) => holding.mint)
  const batch = useTokenReports(mints)
  // Without the account yet (it arrives a moment after the signature) the queries wait, and so does the page.
  const loading = !account || holdings.isPending || (mints.length > 0 && batch.isPending)
  const error = holdings.error ?? batch.error
  if (loading || error) return { error: !!error, loading, summary: null } as const
  return {
    error: false,
    held: held.length,
    loading: false,
    summary: homeWallet(walletTokens(held, batch.data ?? [])),
    truncated: holdings.data?.truncated ?? false,
  } as const
}

function ResultCard({ result }: { result: ReturnType<typeof useGuardResult> }) {
  if (result.loading) {
    return (
      <View accessibilityLabel="Sniffing your wallet" accessible style={styles.card}>
        <Skeleton height={SKELETON_LINE} width={SKELETON_LINE_WIDTH} />
        <Skeleton height={SKELETON_BAR} radius={radius.full} />
      </View>
    )
  }
  if (!result.summary) return null
  const { counts, headline, junk, watched } = result.summary
  return (
    <View style={styles.card}>
      <View style={styles.headline}>
        {headline.big ? <AppText variant="big">{headline.big}</AppText> : null}
        <AppText style={styles.headlineText} variant="body">
          {headline.text}
        </AppText>
      </View>
      {watched.length > 0 ? (
        <DataBar
          segments={[
            { color: color.dataHigh, key: 'high', value: counts.high },
            { color: color.dataMid, key: 'medium', value: counts.medium },
            { color: color.dataLow, key: 'low', value: counts.low },
            { color: color.surface, key: 'unknown', value: counts.unknown },
          ]}
        />
      ) : null}
      {junk > 0 ? (
        <AppText color={color.muted} variant="caption">
          Airdrop junk is left out. Clean it up in Wallet.
        </AppText>
      ) : null}
    </View>
  )
}

export function GuardStep({ onCheck, onWallet }: { onCheck: () => void; onWallet: () => void }) {
  const insets = useSafeAreaInsets()
  const result = useGuardResult()
  const line = result.error
    ? 'I could not read your wallet just now. Wallet tries again when you open it.'
    : result.summary
      ? guardLine({ held: result.held, truncated: result.truncated })
      : null

  return (
    <StepPage
      foot={
        <>
          <Button label="Show my wallet" onPress={onWallet} />
          <Button label="Check a token" onPress={onCheck} variant="text" />
        </>
      }
    >
      <View style={[stepStyles.centre, { paddingTop: insets.top + space.section }]}>
        <View style={stepStyles.dog}>
          <Barkley height={DOG} pose="wag" />
        </View>
        <AppText style={stepStyles.centred} variant="title">
          I’m on guard.
        </AppText>
        {line ? (
          <AppText color={color.muted} style={[stepStyles.centred, stepStyles.lead]} variant="body">
            {line}
          </AppText>
        ) : null}
      </View>
      <ResultCard result={result} />
    </StepPage>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.white,
    borderRadius: radius.lg,
    gap: space.md,
    marginHorizontal: space.page,
    marginTop: space.group,
    padding: space.lg,
  },
  headline: { alignItems: 'baseline', flexDirection: 'row', gap: space.md },
  headlineText: { flex: 1 },
})
