// A box you tick. Only where something is chosen before it happens: revoke these, burn those.
import { StyleSheet, View } from 'react-native'

import { Icon } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color } from '@/features/ui/theme'

/** Measured from the design: 22 square, softly rounded, the tick 14 wide. */
const BOX = 22
const CORNER = 7
const TICK = 14
const EMPTY_BORDER = '#B9B5AB'

export function Checkbox({
  checked,
  label,
  onChange,
}: {
  checked: boolean
  /** What is being chosen, for a screen reader. */
  label: string
  onChange: (next: boolean) => void
}) {
  return (
    <Tap
      accessibilityLabel={label}
      accessibilityRole="checkbox"
      onPress={() => onChange(!checked)}
      selected={checked}
      style={styles.hit}
    >
      <View style={[styles.box, checked ? styles.on : styles.off]}>
        {checked ? <Icon color={color.white} name="check" size={TICK} /> : null}
      </View>
    </Tap>
  )
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    borderRadius: CORNER,
    height: BOX,
    justifyContent: 'center',
    width: BOX,
  },
  hit: { alignItems: 'center', height: BOX, justifyContent: 'center', width: BOX },
  off: { backgroundColor: 'transparent', borderColor: EMPTY_BORDER, borderWidth: 2 },
  on: { backgroundColor: color.ink },
})
