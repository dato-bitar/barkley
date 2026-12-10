// The one answer of the page: a card in the verdict's colour with Barkley big inside it, as on the wallet.
// No score next to it — "44 of 100" beside "High risk" reads like the middle (token_art.py, step 4).
import { StyleSheet, View } from 'react-native'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import { BarkleyCard } from '@/features/barkley/ui/barkley-card'
import { evenLines } from '@/features/barkley/util/report-view'
import { AppText } from '@/features/ui'
import { color, VERDICT } from '@/features/ui/theme'

/** Measured from the design: the card, Barkley in it, and where the words sit. */
export const VERDICT_CARD_HEIGHT = 190
const DOG = { height: 214, overhang: 0.7, top: 4, fadeHeight: 80 }
const TEXT_TOP = 60
const TEXT_LEFT = 22
const VOICE_GAP = 11
/** Keeps the verdict clear of Barkley's left edge. */
const TEXT_WIDTH = 190

/** White on the red, black on the two tints — the same two inks as the wallet's card. */
const INK: Record<RiskLevel, string> = { high: color.white, low: color.ink, medium: color.ink }

export function VerdictCard({ level }: { level: RiskLevel }) {
  const look = VERDICT[level]

  return (
    <BarkleyCard background={look.stage} dog={{ ...DOG, pose: look.pose }} height={VERDICT_CARD_HEIGHT}>
      <View style={styles.text}>
        <AppText color={INK[level]} numberOfLines={1} variant="verdictCard">
          {look.label}
        </AppText>
        <AppText color={INK[level]} style={styles.voice} variant="cardVoice">
          {evenLines(look.voice)}
        </AppText>
      </View>
    </BarkleyCard>
  )
}

const styles = StyleSheet.create({
  text: { maxWidth: TEXT_WIDTH + TEXT_LEFT, paddingLeft: TEXT_LEFT, paddingTop: TEXT_TOP },
  voice: { marginTop: VOICE_GAP },
})
