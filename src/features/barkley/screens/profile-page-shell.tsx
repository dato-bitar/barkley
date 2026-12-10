// The frame every settings page wears: one neutral stage with the title, then paper with rows below
// (FRONTEND-PLAN §10, "7 Komposition"). No mascot on these pages — Barkley only shows up at key moments.
import { useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AppText, Button, GlassButton, Sheet, Stage, Tap } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'

export function ProfilePage({
  /** A pushed page carries a back circle; a tab root does not. */
  back = true,
  caption,
  children,
  /** A tab root leaves room for the floating dock. */
  withDock = false,
  title,
}: {
  back?: boolean
  caption?: string
  children: ReactNode
  withDock?: boolean
  title: string
}) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const bottom = (withDock ? size.dock + space.page : 0) + insets.bottom + space.section

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottom }} style={styles.page}>
      <Stage
        background={color.surface}
        bottomPad={space.section + space.lg}
        left={back ? <GlassButton icon="back" label="Back" onPress={() => router.back()} /> : null}
      >
        <View style={styles.head}>
          <AppText variant="title">{title}</AppText>
          {caption ? (
            <AppText color={color.muted} variant="caption">
              {caption}
            </AppText>
          ) : null}
        </View>
      </Stage>
      <Sheet>
        <View style={styles.body}>{children}</View>
      </Sheet>
    </ScrollView>
  )
}

/** A setting you flip. The switch is ink when on: the brand colour never lands on a control. */
export function SwitchRow({
  label,
  note,
  onChange,
  value,
}: {
  label: string
  note?: string
  onChange: (next: boolean) => void
  value: boolean
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <AppText variant="rowTitle">{label}</AppText>
        {note ? (
          <AppText color={color.muted} variant="caption">
            {note}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        ios_backgroundColor={color.line}
        onValueChange={onChange}
        thumbColor={color.white}
        trackColor={{ false: color.line, true: color.ink }}
        value={value}
      />
    </View>
  )
}

/** Dark red words on the page. Destructive things are never a red fill (FRONTEND-PLAN §10 step 4). */
export function DangerButton({ hint, label, onPress }: { hint?: string; label: string; onPress: () => void }) {
  return (
    <Tap accessibilityHint={hint} accessibilityLabel={label} onPress={onPress} style={styles.danger}>
      <AppText color={color.highInk} variant="button">
        {label}
      </AppText>
    </Tap>
  )
}

/** Something that cannot be undone, with the question asked right here so no sheet has to open. */
export function DangerAction({
  confirmLabel,
  label,
  onConfirm,
  question,
}: {
  confirmLabel: string
  label: string
  onConfirm: () => void
  question: string
}) {
  const [armed, setArmed] = useState(false)

  if (!armed) {
    return <DangerButton hint="Asks you to confirm first" label={label} onPress={() => setArmed(true)} />
  }

  return (
    <View style={styles.confirm}>
      <AppText variant="body">{question}</AppText>
      <View style={styles.confirmRow}>
        <Button fullWidth={false} label="Keep it" onPress={() => setArmed(false)} variant="secondary" />
        <DangerButton
          label={confirmLabel}
          onPress={() => {
            setArmed(false)
            onConfirm()
          }}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: space.section, paddingHorizontal: space.page, paddingTop: space.section },
  confirm: { gap: space.md },
  confirmRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  danger: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: size.tap },
  head: { gap: space.sm, marginTop: space.md, maxWidth: 290 },
  page: { backgroundColor: color.paper },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: size.row, paddingVertical: space.sm },
  rowText: { flex: 1, minWidth: 0 },
})
