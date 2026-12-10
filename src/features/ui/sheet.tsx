// Sheet: the paper leaf that reaches 32 into the stage. Barkley stands on its top edge.
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { Barkley } from '@/features/ui/barkley'
import { poseBox, type BarkleyPose } from '@/features/ui/barkley-art'
import { color, radius, size, space } from '@/features/ui/theme'

export function Sheet({
  barkley,
  children,
}: {
  /** Barkley on the top edge: his paws stand on it, the rest of him is above the paper. */
  barkley?: { pose: BarkleyPose; width?: number }
  children?: ReactNode
}) {
  const width = barkley?.width ?? size.barkleyLean
  // Lifted by his own height, so the bottom of the picture sits exactly on the edge.
  const lift = barkley ? poseBox(barkley.pose, { width }).height : 0

  return (
    <View style={styles.sheet}>
      {barkley ? (
        <View pointerEvents="none" style={[styles.lean, { top: -lift }]}>
          <Barkley pose={barkley.pose} width={width} />
        </View>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  lean: { position: 'absolute', right: space.md, zIndex: 3 },
  sheet: {
    backgroundColor: color.paper,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -radius.xl,
    zIndex: 1,
  },
})
