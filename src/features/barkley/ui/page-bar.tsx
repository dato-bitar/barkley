// The bar a pushed list page starts with: the same 44 row as the token page's bar (report-top.tsx), but
// with nothing in it except the way back. Pinned over the page on its own paper, so the list slides under it.
import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { GlassButton } from '@/features/ui'
import { color, size, space } from '@/features/ui/theme'

export function BackBar() {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <GlassButton icon="back" label="Back" onPress={() => router.back()} surface />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { backgroundColor: color.paper, left: 0, position: 'absolute', right: 0, top: 0 },
  row: {
    height: size.buttonSmall,
    justifyContent: 'center',
    marginTop: space.xs,
    paddingHorizontal: space.page,
  },
})
