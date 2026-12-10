// Stage: the coloured area at the top of every screen, running full width up under the status bar.
import { createContext, useContext, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { size, space } from '@/features/ui/theme'

const OnDarkContext = createContext(false)

/** Is the thing around me standing on a dark stage? Glass circles and chips ask this. */
export function useOnDark(): boolean {
  return useContext(OnDarkContext)
}

export function Stage({
  background,
  bottomPad = space.section,
  children,
  left,
  onDark = false,
  right,
}: {
  background: string
  /** Room under the content, so the sheet's 32 overlap does not cut it off. */
  bottomPad?: number
  children?: ReactNode
  /** Top bar slot, left. */
  left?: ReactNode
  onDark?: boolean
  /** Top bar slot, right. */
  right?: ReactNode
}) {
  const insets = useSafeAreaInsets()

  return (
    <OnDarkContext.Provider value={onDark}>
      <View style={[styles.stage, { backgroundColor: background, paddingBottom: bottomPad, paddingTop: insets.top }]}>
        <StatusBar style={onDark ? 'light' : 'dark'} />
        {left || right ? (
          <View style={styles.top}>
            <View>{left}</View>
            <View>{right}</View>
          </View>
        ) : null}
        {children}
      </View>
    </OnDarkContext.Provider>
  )
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden', paddingHorizontal: space.page },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    height: size.buttonSmall,
    justifyContent: 'space-between',
    marginTop: space.xs,
  },
})
