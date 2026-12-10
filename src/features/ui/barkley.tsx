// Barkley himself: the 3D beagle as a picture. One require per pose so Metro bundles all six.
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native'

import { headCrop, poseBox, type BarkleyPose } from '@/features/ui/barkley-art'
import { color, radius, size as sizes } from '@/features/ui/theme'

const PICTURE: Record<BarkleyPose, ImageSourcePropType> = {
  confused: require('../../../assets/barkley/3d/confused.png'),
  growl: require('../../../assets/barkley/3d/growl.png'),
  ready: require('../../../assets/barkley/3d/ready.png'),
  skeptic: require('../../../assets/barkley/3d/skeptic.png'),
  sleep: require('../../../assets/barkley/3d/sleep.png'),
  wag: require('../../../assets/barkley/3d/wag.png'),
}

/** Barkley at a given width or height; the other side follows the picture. Decorative: the text says it. */
export function Barkley({ height, pose, width }: { height?: number; pose: BarkleyPose; width?: number }) {
  const box = poseBox(pose, height === undefined ? { width: width ?? sizes.barkleyLean } : { height })

  return (
    <Image
      accessibilityIgnoresInvertColors
      resizeMode="contain"
      source={PICTURE[pose]}
      style={{ height: box.height, width: box.width }}
    />
  )
}

/** Just his head, in a circle: the picture is blown up and the circle clips the rest. */
export function BarkleyHead({ pose, size = sizes.barkleyCircle }: { pose: BarkleyPose; size?: number }) {
  const crop = headCrop(pose, size)

  return (
    <View style={[styles.circle, { height: size, width: size }]}>
      <Image
        accessibilityIgnoresInvertColors
        source={PICTURE[pose]}
        style={{ height: crop.height, left: crop.left, position: 'absolute', top: crop.top, width: crop.width }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  circle: { backgroundColor: color.surface, borderRadius: radius.full, overflow: 'hidden' },
})
