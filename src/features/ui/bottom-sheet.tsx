// A blatt from below: the page dims, the paper slides up and is only as tall as what it carries.
// Three parts to build one with: the heading, the part that scrolls, and the buttons that stay in sight.
import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AppText } from '@/features/ui/primitives'
import { color, radius, space } from '@/features/ui/theme'

/** Measured from the design: the paper's top corners and the grab handle above the heading. */
const TOP_RADIUS = 28
const HANDLE = { height: 4, width: 36 }
const HANDLE_COLOR = '#CFCBC1'
/** However much it carries, the page behind it stays visible. */
const MAX_HEIGHT = 0.86

/** The heading of a sheet. Its own part, because a sheet with two steps changes it. */
export function SheetHead({ subtitle, title }: { subtitle?: string; title: string }) {
  return (
    <View style={styles.head}>
      <AppText variant="voice">{title}</AppText>
      {subtitle ? (
        <AppText color={color.muted} variant="caption">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  )
}

/** What a long list sits in, so the buttons below it never scroll out of reach. */
export function SheetBody({ children }: { children: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.bodyContent} style={styles.body}>
      {children}
    </ScrollView>
  )
}

/** The bottom of a sheet: the note and the one button, always in sight. */
export function SheetFoot({ children }: { children: ReactNode }) {
  return <View style={styles.foot}>{children}</View>
}

export function BottomSheet({ children, onClose, open }: { children: ReactNode; onClose: () => void; open: boolean }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={open}>
      <View style={styles.wrap}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.scrim} />
        <View style={[styles.panel, { maxHeight: height * MAX_HEIGHT, paddingBottom: insets.bottom + space.group }]}>
          <View style={styles.handle} />
          {children}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  body: { flexShrink: 1 },
  bodyContent: { gap: space.group, paddingHorizontal: space.page },
  foot: { gap: space.md, paddingHorizontal: space.page, paddingTop: space.group },
  handle: {
    alignSelf: 'center',
    backgroundColor: HANDLE_COLOR,
    borderRadius: radius.full,
    height: HANDLE.height,
    marginBottom: space.lg,
    marginTop: space.md,
    width: HANDLE.width,
  },
  head: { gap: space.xs, paddingBottom: space.group, paddingHorizontal: space.page },
  panel: {
    backgroundColor: color.paper,
    borderTopLeftRadius: TOP_RADIUS,
    borderTopRightRadius: TOP_RADIUS,
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim },
  wrap: { flex: 1, justifyContent: 'flex-end' },
})
