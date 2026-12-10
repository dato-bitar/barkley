// The one credit line every data page ends with. CoinGecko asks for a linked credit
// (https://brand.coingecko.com/resources/attribution-guide); "Powered by" with a link to the API page is one of its forms.
import * as Linking from 'expo-linking'
import { StyleSheet, View } from 'react-native'

import { AppText, Tap } from '@/features/ui'
import { color, space } from '@/features/ui/theme'

export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api'

/** "Not financial advice. Powered by CoinGecko API" — the second part is a link. */
export function CoinGeckoCredit({ lead = 'Not financial advice.' }: { lead?: string | null }) {
  return (
    <View style={styles.row}>
      {lead ? (
        <AppText color={color.muted} variant="caption">
          {lead}
        </AppText>
      ) : null}
      <Tap
        accessibilityLabel="Powered by CoinGecko API, opens coingecko.com"
        accessibilityRole="link"
        onPress={() => void Linking.openURL(COINGECKO_API_URL).catch(() => undefined)}
      >
        <AppText style={styles.link} variant="label">
          Powered by CoinGecko API
        </AppText>
      </Tap>
    </View>
  )
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
  row: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, justifyContent: 'center' },
})
