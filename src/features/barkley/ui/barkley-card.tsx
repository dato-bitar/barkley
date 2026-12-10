// A card with Barkley big on the right, cut by its edges and fading into its colour, the same treatment
// as on the start page. The text stays on the left, where nothing covers it.
import type { ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { Barkley } from '@/features/ui'
import { poseBox, type BarkleyPose } from '@/features/ui/barkley-art'
import { space } from '@/features/ui/theme'

/** Measured from the design. */
const CARD_RADIUS = 28
/** How far he hangs over the right edge: his left edge sits at this fraction of his own width. */
const OVERHANG = 0.8
const TOP = 8
/** How much of the card's bottom he fades into, and how far the fade goes. */
const FADE_HEIGHT = 70
const FADE_END_INSET = 4
const FADE_OPACITY = 0.92

export interface CardDog {
  pose: BarkleyPose
  height: number
  /** Overrides the defaults when a card needs him a little further in or down. */
  overhang?: number
  top?: number
  fadeHeight?: number
}

export function BarkleyCard({
  background,
  children,
  dog,
  height,
}: {
  background: string
  children?: ReactNode
  /** Left out for a card that carries no dog, e.g. while it is loading. */
  dog?: CardDog
  height: number
}) {
  const width = useWindowDimensions().width - 2 * space.page
  const box = dog ? poseBox(dog.pose, { height: dog.height }) : null
  const fade = height - (dog?.fadeHeight ?? FADE_HEIGHT)

  return (
    <View style={[styles.card, { backgroundColor: background, height }]}>
      {box && dog ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View
            style={{ left: width - box.width * (dog.overhang ?? OVERHANG), position: 'absolute', top: dog.top ?? TOP }}
          >
            <Barkley height={dog.height} pose={dog.pose} />
          </View>
          <Svg height={height} style={StyleSheet.absoluteFill} width={width}>
            <Defs>
              <LinearGradient id="cardFade" x1="0" x2="0" y1="0" y2="1">
                <Stop offset={fade / height} stopColor={background} stopOpacity={0} />
                <Stop offset={(height - FADE_END_INSET) / height} stopColor={background} stopOpacity={FADE_OPACITY} />
                <Stop offset={1} stopColor={background} stopOpacity={FADE_OPACITY} />
              </LinearGradient>
            </Defs>
            <Rect fill="url(#cardFade)" height={height} width={width} x={0} y={0} />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: CARD_RADIUS, overflow: 'hidden' },
})
