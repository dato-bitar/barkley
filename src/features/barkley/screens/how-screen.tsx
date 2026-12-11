// How Barkley checks: the eleven checks of the token page, each as the plain question it answers.
// Static text on purpose — no language model writes a safety answer here. The circles are neutral:
// here nothing has been measured yet, so nothing is red or green (that happens on a token's own page).
import { StyleSheet, View } from 'react-native'

import { Group, ProfilePage } from '@/features/barkley/screens/profile-page-shell'
import { CoinGeckoCredit } from '@/features/barkley/ui/coingecko-credit'
import { AppText, IconCircle, Rows } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { color, space } from '@/features/ui/theme'

/** A check row holds two lines, so it is taller than the 64 of a list row (report-why.tsx). */
const ROW = 70

interface Check {
  icon: IconName
  /** What Barkley looks at and why it matters, in one sentence. */
  note: string
  /** The question the check answers, in the words of the token page. */
  question: string
}

/** The same eleven checks the server runs, in the order the token page explains them. */
const CHECKS: readonly Check[] = [
  {
    icon: 'switch',
    note: 'Some tokens let you buy but never sell, and Barkley looks for that pattern first.',
    question: 'Can you sell it?',
  },
  {
    icon: 'wallet',
    note: 'That money is what you sell into, so too little of it means you may not get out.',
    question: 'Money in the trading pools',
  },
  {
    icon: 'plus',
    note: 'A creator who kept that right can print more any time and make yours worth less.',
    question: 'Can new tokens be created?',
  },
  {
    icon: 'lock',
    note: 'A freeze permission lets the creator lock your tokens so you cannot sell or move them.',
    question: 'Can your tokens be frozen?',
  },
  {
    icon: 'refresh',
    note: 'Most rug pulls happen in the first hours, so a token that started minutes ago has no track record.',
    question: 'How long has it traded?',
  },
  {
    icon: 'arrowDown',
    note: 'A price that already collapsed usually means the money has left.',
    question: 'What the price did in 24 hours',
  },
  {
    // Not the star: in this app a star means a favorite (DESIGN-PRINCIPLES 6).
    icon: 'sealCheck',
    note: 'CoinGecko scores how healthy the pools, the trading and the project info look.',
    question: 'What CoinGecko thinks of it',
  },
  {
    icon: 'share',
    note: 'When ten wallets own most of the supply, one sale can take the price down with it.',
    question: 'Who holds it',
  },
  {
    icon: 'user',
    note: 'A big share can be sold into you, and nothing left can mean the creator walked away.',
    question: 'What the creator still holds',
  },
  {
    icon: 'search',
    note: 'A listing means a human reviewed the token, and impersonators almost never are.',
    question: 'Listed on CoinGecko',
  },
  {
    icon: 'globe',
    note: 'They prove nothing on their own, but their absence is telling.',
    question: 'A website or socials',
  },
]

const SOURCES: readonly { note: string; title: string }[] = [
  {
    note: 'Pools, trading, holders, the trust score and the project links come from CoinGecko.',
    title: 'CoinGecko onchain data',
  },
  {
    note: 'The permissions on the token itself, like minting and freezing, are read from the chain.',
    title: 'The Solana network',
  },
]

/** One check, in the shape the token page uses for a finding: the circle, the question, what it means. */
function CheckRow({ check }: { check: Check }) {
  return (
    <View style={styles.row}>
      <IconCircle icon={check.icon} variant="neutral" />
      <View style={styles.rowText}>
        <AppText variant="rowTitle">{check.question}</AppText>
        <AppText color={color.muted} variant="caption">
          {check.note}
        </AppText>
      </View>
    </View>
  )
}

export function HowScreen() {
  return (
    <ProfilePage title="How Barkley checks">
      <AppText variant="body">
        Barkley runs the same eleven checks on every token, all of them on public data, and shows you what each one
        found.
      </AppText>

      <Rows>
        {CHECKS.map((check) => (
          <CheckRow check={check} key={check.question} />
        ))}
      </Rows>

      <Group head="Where the data comes from">
        <View style={styles.sources}>
          {SOURCES.map((source) => (
            <View key={source.title} style={styles.source}>
              <AppText variant="rowTitle">{source.title}</AppText>
              <AppText color={color.muted} variant="caption">
                {source.note}
              </AppText>
            </View>
          ))}
          <CoinGeckoCredit />
        </View>
      </Group>
    </ProfilePage>
  )
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: ROW },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  source: { gap: space.xs },
  sources: { gap: space.lg },
})
