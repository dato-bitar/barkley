// The frame the four settings pages wear: the off-white paper all the way, the pinned top bar of the token
// page with the back circle, then one title alone (DESIGN-PRINCIPLES 4 and 5 — no coloured stage here,
// colour belongs to a verdict). Blocks below it are 32 apart, 12 inside, measured by what you see.
import { useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { topBarHeight } from '@/features/barkley/screens/report-top'
import { AppText, Button, GlassButton, SectionHead, Tap } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, size, space } from '@/features/ui/theme'

const TITLE = inkInset('title')
/** A group's head is a line of text, so it carries its own empty room above the capitals. */
const HEAD = inkInset('label')

export function ProfilePage({ children, title }: { children: ReactNode; title: string }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const bar = topBarHeight(insets.top)

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + space.section,
          paddingTop: bar + visibleGap(space.section, 0, TITLE.above),
        }}
        style={styles.page}
      >
        <View style={styles.body}>
          <AppText variant="title">{title}</AppText>
          <View style={[styles.blocks, { marginTop: visibleGap(space.section, TITLE.below) }]}>{children}</View>
        </View>
      </ScrollView>
      {/* On the same paper as the page, so the title simply slides under it (report-screen.tsx). */}
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <View style={styles.barRow}>
          <GlassButton icon="back" label="Back" onPress={() => router.back()} surface />
        </View>
      </View>
    </View>
  )
}

/**
 * One block under its head. The head's own empty room is pulled off the top, so what you see between
 * two blocks stays 32 and is not 32 plus the slack of a line of text.
 */
export function Group({ children, head }: { children: ReactNode; head: string }) {
  return (
    <View style={{ marginTop: -HEAD.above }}>
      <SectionHead label={head} />
      <View style={{ marginTop: visibleGap(space.md, HEAD.below) }}>{children}</View>
    </View>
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
  bar: { backgroundColor: color.paper, left: 0, paddingHorizontal: space.page, position: 'absolute', right: 0, top: 0 },
  barRow: {
    alignItems: 'center',
    flexDirection: 'row',
    height: size.buttonSmall,
    justifyContent: 'space-between',
    marginTop: space.xs,
  },
  blocks: { gap: space.section },
  body: { paddingHorizontal: space.page },
  confirm: { gap: space.md },
  confirmRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  danger: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: size.tap },
  page: { backgroundColor: color.paper, flex: 1 },
  row: { alignItems: 'center', flexDirection: 'row', gap: space.md, minHeight: size.row, paddingVertical: space.sm },
  rowText: { flex: 1, minWidth: 0 },
})
