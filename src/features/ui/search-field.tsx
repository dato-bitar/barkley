// The one box on the Check stage: it straddles the stage edge and carries paste and scan.
import type { ReactNode, Ref } from 'react'
import { StyleSheet, TextInput, type TextInputInstance, View } from 'react-native'

import { Icon } from '@/features/ui/primitives'
import { Tap } from '@/features/ui/tap'
import { color, maxTextScale, radius, shadow, size, space, type } from '@/features/ui/theme'

const ICON = 20
/** Measured from the reference: 6 right inset so the 44 circles sit flush, 10 between the parts. */
const PAD_RIGHT = 6
const GAP = 10
/** How far the field hangs into the paper below the stage. */
const STRADDLE = -28

export function SearchField({
  autoFocus,
  inputRef,
  onBlur,
  onChangeText,
  onClear,
  onFocus,
  onPaste,
  onScan,
  onSubmit,
  placeholder = 'Token, wallet or link',
  value,
}: {
  autoFocus?: boolean
  inputRef?: Ref<TextInputInstance>
  onBlur?: () => void
  onChangeText: (next: string) => void
  /** Shown as an x while there is text; it replaces paste and scan, which make no sense then. */
  onClear?: () => void
  /** The start page shows what you checked last while the field is focused and empty. */
  onFocus?: () => void
  onPaste?: () => void
  onScan?: () => void
  onSubmit?: () => void
  placeholder?: string
  value: string
}) {
  return (
    <View style={styles.field}>
      <Icon color={color.muted} name="search" size={ICON} />
      <TextInput
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        maxFontSizeMultiplier={maxTextScale}
        onBlur={onBlur}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={color.muted}
        ref={inputRef}
        returnKeyType="search"
        style={styles.input}
        value={value}
      />
      {onClear && value ? (
        <FieldButton icon="close" label="Clear search" onPress={onClear} />
      ) : (
        <>
          {onPaste ? <FieldButton icon="paste" label="Paste from clipboard" onPress={onPaste} /> : null}
          {onScan ? <FieldButton icon="scan" label="Scan a QR code" onPress={onScan} /> : null}
        </>
      )}
    </View>
  )
}

function FieldButton({
  icon,
  label,
  onPress,
}: {
  icon: 'close' | 'paste' | 'scan'
  label: string
  onPress: () => void
}) {
  return (
    <Tap
      accessibilityLabel={label}
      background={color.surface}
      onPress={onPress}
      pressedBackground={color.surfacePressed}
      style={styles.inner}
    >
      <Icon color={color.ink} name={icon} size={ICON} />
    </Tap>
  )
}

/** Put the field in here to let it hang over the stage edge. */
export function SearchFieldZone({ children }: { children: ReactNode }) {
  return <View style={styles.zone}>{children}</View>
}

const styles = StyleSheet.create({
  field: {
    ...shadow.field,
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: GAP,
    height: size.field,
    paddingLeft: space.lg,
    paddingRight: PAD_RIGHT,
  },
  inner: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: size.buttonSmall,
    justifyContent: 'center',
    width: size.buttonSmall,
  },
  input: { ...type.body, color: color.ink, flex: 1, minWidth: 0, padding: 0 },
  zone: { marginHorizontal: space.page, marginTop: STRADDLE, zIndex: 2 },
})
