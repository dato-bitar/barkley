// The links last, not first: a Website button next to a High risk verdict would be an invitation to a scam
// page. Barkley judges first, then lets you go (token_links.py, step 7).
import * as Linking from 'expo-linking'
import { StyleSheet, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { safeHttpsUrl } from '@/features/barkley/util/safe-url'
import { AppText, Icon, Tap } from '@/features/ui'
import type { IconName } from '@/features/ui/generated/icons'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, radius, space } from '@/features/ui/theme'

/** Measured from the design: the pill, its glyph and the little arrow that says "leaves the app". */
const PILL = 40
const GLYPH = 16
const ARROW = 13

const HEAD = inkInset('head')
const NOTE = inkInset('note')

/** The empty room over the head "Links". */
export const LINKS_HEAD_SLACK = HEAD.above

/** Opening a link must never throw: a phone with nothing to open it with is not an error screen. */
async function openLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url)
  } catch {
    // Nothing to do — the user stays on the report.
  }
}

function Pill({ icon, label, url }: { icon: IconName; label: string; url: string }) {
  return (
    <Tap
      accessibilityHint="Opens outside the app"
      accessibilityLabel={label}
      accessibilityRole="link"
      background={color.surface}
      onPress={() => void openLink(url)}
      pressedBackground={color.surfacePressed}
      style={styles.pill}
    >
      <Icon color={color.ink} name={icon} size={GLYPH} />
      <AppText variant="pill">{label}</AppText>
      <Icon color={color.muted} name="external" size={ARROW} />
    </Tap>
  )
}

export function LinksBlock({ report }: { report: RiskReport }) {
  // Website, X and Telegram come from the token's own metadata: whoever minted it chose them. Solscan is
  // always there, because looking the address up yourself never depends on the creator.
  const links = [
    { icon: 'globe' as IconName, label: 'Website', url: safeHttpsUrl(report.links.website) },
    { icon: 'xLogo' as IconName, label: 'X', url: safeHttpsUrl(report.links.twitter) },
    { icon: 'telegram' as IconName, label: 'Telegram', url: safeHttpsUrl(report.links.telegram) },
    { icon: 'search' as IconName, label: 'Solscan', url: `https://solscan.io/token/${report.address}` },
  ].filter((item): item is { icon: IconName; label: string; url: string } => item.url !== null)

  return (
    <View>
      <AppText variant="head">Links</AppText>
      <AppText color={color.muted} style={styles.note} variant="note">
        Set by the token’s creator. Barkley did not check them.
      </AppText>
      <View style={styles.pills}>
        {links.map((link) => (
          <Pill icon={link.icon} key={link.label} label={link.label} url={link.url} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  note: { marginTop: visibleGap(space.md, HEAD.below, NOTE.above) },
  pill: {
    alignItems: 'center',
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: space.sm,
    height: PILL,
    paddingHorizontal: space.lg - 2,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: visibleGap(space.md, NOTE.below, 0) },
})
