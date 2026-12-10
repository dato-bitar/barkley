// How Barkley checks: the 11 checks in plain English, and what "critical" means (FRONTEND-PLAN §4.11).
// Static text on purpose — no language model writes a safety answer here.
import { StyleSheet, View } from 'react-native'

import { ProfilePage } from '@/features/barkley/screens/profile-page-shell'
import { AppText, Chip, SectionHead } from '@/features/ui'
import { color, space } from '@/features/ui/theme'

interface Check {
  /** A critical red flag makes a token High risk on its own. */
  critical: boolean
  text: string
  title: string
}

const CHECKS: readonly Check[] = [
  {
    critical: true,
    text: 'Some tokens let you buy but never sell. Barkley looks for that pattern before you spend anything.',
    title: 'Can you sell it?',
  },
  {
    critical: true,
    text: 'Money sitting in the trading pools is what you sell into. Little money means you may not get out.',
    title: 'Money in the trading pools',
  },
  {
    critical: true,
    text: 'If the creator kept the right to mint, they can print new tokens any time and make yours worth less.',
    title: 'New tokens can be created',
  },
  {
    critical: true,
    text: 'A freeze permission lets the creator lock the tokens in your wallet so you cannot sell or move them.',
    title: 'Your tokens can be frozen',
  },
  {
    critical: true,
    text: 'A token that started trading minutes ago has no track record. Most rug pulls happen in the first hours.',
    title: 'Trading since',
  },
  {
    critical: true,
    text: 'A price that collapsed in the last 24 hours usually means the money has already left.',
    title: 'Price last 24 hours',
  },
  {
    critical: true,
    text: 'CoinGecko scores how healthy a pool looks. A very low score is a red flag on its own.',
    title: 'CoinGecko trust score',
  },
  {
    critical: false,
    text: 'When ten wallets own most of the supply, a single sale can take the price down with it.',
    title: 'Top 10 wallets own',
  },
  {
    critical: false,
    text: 'A creator holding a big share can sell into you. A creator holding nothing may have walked away.',
    title: 'Creator still holds',
  },
  {
    critical: false,
    text: 'Being listed on CoinGecko’s main site means a human reviewed the token. Impersonators almost never are.',
    title: 'Listed on CoinGecko',
  },
  {
    critical: false,
    text: 'A website, an X account or a Telegram group is no proof of anything, but their absence is telling.',
    title: 'Website or socials',
  },
]

/** An explanation is allowed to run long, so this is not the 64-high list row with its two lines. */
function CheckEntry({ check }: { check: Check }) {
  return (
    <View style={styles.entry}>
      <View style={styles.entryHead}>
        <AppText style={styles.entryTitle} variant="rowTitle">
          {check.title}
        </AppText>
        {check.critical ? <Chip background={color.surface} icon="high" label="Critical" tint={color.ink} /> : null}
      </View>
      <AppText color={color.muted} variant="caption">
        {check.text}
      </AppText>
    </View>
  )
}

export function HowScreen() {
  return (
    <ProfilePage caption="The 11 checks behind every verdict" title="How Barkley checks">
      <View style={{ gap: space.md }}>
        <AppText variant="body">
          Every verdict comes from public onchain data that CoinGecko collects through GeckoTerminal. Barkley runs the
          same eleven checks on every token and shows you what each one found.
        </AppText>
        <AppText variant="body">
          Seven of them are critical: one red flag there makes a token High risk by itself, however good the rest looks.
          The other four move the score.
        </AppText>
      </View>

      <View style={{ gap: space.md }}>
        <SectionHead label="The checks" note="7 critical" />
        <View style={styles.list}>
          {CHECKS.map((check) => (
            <CheckEntry check={check} key={check.title} />
          ))}
        </View>
      </View>

      <View style={{ gap: space.md }}>
        <SectionHead label="Two rules" />
        <AppText variant="body">
          <AppText variant="rowTitle">No data does not count. </AppText>
          When a check has no answer, it never counts as a pass. It is shown as “No data” and the verdict rests on the
          checks that did answer.
        </AppText>
        <AppText variant="body">
          <AppText variant="rowTitle">Barkley never says “safe”. </AppText>
          The best verdict is Low risk: no red flags in the onchain data Barkley can see. That is not a promise, and it
          is not financial advice.
        </AppText>
        <AppText color={color.muted} variant="caption">
          Powered by CoinGecko API, onchain data through GeckoTerminal.
        </AppText>
      </View>
    </ProfilePage>
  )
}

const styles = StyleSheet.create({
  entry: { gap: space.xs },
  entryHead: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  entryTitle: { flexShrink: 1 },
  list: { gap: space.lg },
})
