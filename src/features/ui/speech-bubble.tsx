// What Barkley says, in white, with the corner pointing at him.
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/features/ui/primitives'
import { color, space } from '@/features/ui/theme'

/** Measured from the reference: the type scale has no 16 radius and no 9 padding step. */
const CORNER = space.lg
const CORNER_TIP = space.xs
const PAD_V = 9
const MAX_WIDTH = 196

export function SpeechBubble({ text }: { text: string }) {
  return (
    <View style={styles.bubble}>
      <AppText color={color.ink} variant="bubble">
        {text}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-start',
    backgroundColor: color.white,
    borderBottomLeftRadius: CORNER,
    borderBottomRightRadius: CORNER_TIP,
    borderTopLeftRadius: CORNER,
    borderTopRightRadius: CORNER,
    maxWidth: MAX_WIDTH,
    paddingHorizontal: space.md,
    paddingVertical: PAD_V,
  },
})
