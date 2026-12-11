// Scan: the one dark page of the app, because the camera is the content. Everything else floats over it:
// back and torch on top, the frame in the middle, one white pill at the bottom (DESIGN-PRINCIPLES 1 and 5).
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { type Href, useFocusEffect, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Platform, StyleSheet, useWindowDimensions, Vibration, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ScanAsk } from '@/features/barkley/screens/scan-ask'
import { parseScan, type ScanTarget } from '@/features/barkley/util/parse-scan'
import { AppText, Icon, Tap } from '@/features/ui'
import { inkInset, visibleGap } from '@/features/ui/ink'
import { color, radius, size, space } from '@/features/ui/theme'

const NO_MATCH = 'That code is not a Solana token or wallet.'
/** Long enough to read the line, short enough that the camera feels live again. */
const ERROR_MS = 3000
/** No haptics package in the app: Android's shortest buzz is the closest thing to a tap. */
const HAPTIC_MS = 10
const ICON = 20
/** Measured from the design: the frame never grows past this, and a bracket is a fifth of its side. */
const FRAME_MAX = 300
const FRAME_RADIUS = 28
const CORNER = 56
const BRACKET = 3

function hrefOf(target: ScanTarget): Href {
  return (target.kind === 'token' ? `/token/${target.mint}` : `/wallet/tokens?owner=${target.owner}`) as Href
}

/**
 * One code opens one page. A code that means nothing leaves a line for three seconds instead. The camera sees
 * the same sticker thirty times a second, so a code it has already acted on is ignored until another one comes
 * along — otherwise walking back from the report would open it again at once. A tap on Paste always counts.
 */
function useScanRouting() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const openedOne = useRef(false)
  const acted = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Back from a report: the camera stayed alive, so let it open the next code.
  useFocusEffect(
    useCallback(() => {
      openedOne.current = false
    }, []),
  )

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const complain = useCallback(() => {
    setError(NO_MATCH)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setError(null), ERROR_MS)
  }, [])

  const open = useCallback(
    (raw: string, again: boolean) => {
      if (openedOne.current) return
      if (!again && acted.current === raw) return
      acted.current = raw
      const target = parseScan(raw)
      if (!target) {
        complain()
        return
      }
      openedOne.current = true
      setError(null)
      if (Platform.OS === 'android') Vibration.vibrate(HAPTIC_MS)
      router.push(hrefOf(target))
    },
    [complain, router],
  )

  const paste = useCallback(() => {
    void (async () => {
      try {
        open(await Clipboard.getStringAsync(), true)
      } catch {
        // No clipboard, or the phone refused it: the same line as a code we cannot read.
        complain()
      }
    })()
  }, [complain, open])

  return { error, onScanned: (raw: string) => open(raw, false), paste }
}

/** The generated icon set has no torch, so Phosphor's flashlight (bold) sits here on its own. */
const TORCH =
  '<path d="M184,12H72A20,20,0,0,0,52,32V77.33a20.12,20.12,0,0,0,4,12L76,116V224a20,20,0,0,0,20,20h64a20,20,0,0,0,20-20V116l20-26.67a20.12,20.12,0,0,0,4-12V32A20,20,0,0,0,184,12Zm-4,24V52H76V36Zm-20,66.67a20.12,20.12,0,0,0-4,12V220H100V114.67a20.12,20.12,0,0,0-4-12L76,76H180ZM140,120v32a12,12,0,0,1-24,0V120a12,12,0,0,1,24,0Z"/>'

function TorchGlyph({ tint }: { tint: string }) {
  return (
    <SvgXml
      color={tint}
      height={ICON}
      width={ICON}
      xml={`<svg viewBox="0 0 256 256"><g fill="currentColor">${TORCH}</g></svg>`}
    />
  )
}

/** The glass circle of every other page, but on a camera there is only dark to shine through. */
function Disc({
  children,
  label,
  on = false,
  onPress,
}: {
  children: ReactNode
  label: string
  on?: boolean
  onPress: () => void
}) {
  return (
    <Tap
      accessibilityLabel={label}
      background={on ? color.white : color.scrim}
      onPress={onPress}
      selected={on}
      style={styles.disc}
    >
      {children}
    </Tap>
  )
}

/** Four white brackets, nothing else: a full box would fight the thing you are pointing at. */
function Frame({ side }: { side: number }) {
  return (
    <View style={{ height: side, width: side }}>
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
    </View>
  )
}

function ScanCamera({
  error,
  onPaste,
  onScanned,
}: {
  error: string | null
  onPaste: () => void
  onScanned: (raw: string) => void
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [torch, setTorch] = useState(false)
  const side = Math.round(Math.min(width - 2 * space.section, FRAME_MAX))

  return (
    <View style={styles.dark}>
      <StatusBar style="light" />
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        enableTorch={torch}
        facing="back"
        onBarcodeScanned={({ data }) => onScanned(data)}
        style={StyleSheet.absoluteFill}
      />

      {/* One layer over the camera: dim above, the frame's own row, dim below. The frame stays centred. */}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <View pointerEvents="box-none" style={[styles.dim, { paddingTop: insets.top + space.xs }]}>
          <View pointerEvents="box-none" style={styles.top}>
            <Disc label="Back" onPress={() => router.back()}>
              <Icon color={color.white} name="back" size={ICON} />
            </Disc>
            {/* Expo's camera cannot say whether a lens has a torch; every Android back camera does. */}
            {Platform.OS === 'web' ? null : (
              <Disc
                label={torch ? 'Torch on, tap to turn it off' : 'Turn the torch on'}
                on={torch}
                onPress={() => setTorch(!torch)}
              >
                <TorchGlyph tint={torch ? color.ink : color.white} />
              </Disc>
            )}
          </View>
        </View>

        <View pointerEvents="none" style={[styles.frameRow, { height: side }]}>
          <View style={styles.dim} />
          <Frame side={side} />
          <View style={styles.dim} />
        </View>

        <View pointerEvents="box-none" style={[styles.below, { paddingBottom: insets.bottom + space.page }]}>
          <View pointerEvents="none" style={styles.words}>
            <AppText color={color.white} style={styles.centred} variant="rowTitle">
              Point at a token’s QR code.
            </AppText>
            <AppText color={color.surface} style={styles.centred} variant="caption">
              Addresses and Solana links work too.
            </AppText>
          </View>

          <View pointerEvents="box-none" style={styles.actions}>
            {error ? (
              <AppText color={color.surface} style={styles.centred} variant="caption">
                {error}
              </AppText>
            ) : null}
            <Tap
              accessibilityLabel="Paste address"
              background={color.white}
              onPress={onPaste}
              pressedBackground={color.surfacePressed}
              style={styles.pill}
            >
              <Icon name="paste" size={ICON} />
              <AppText variant="button">Paste address</AppText>
            </Tap>
          </View>
        </View>
      </View>
    </View>
  )
}

export function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const { error, onScanned, paste } = useScanRouting()

  // The first frame before Android has answered: dark, so the page does not flash paper.
  if (!permission) return <View style={styles.dark} />

  if (!permission.granted) {
    return (
      <ScanAsk
        denied={!permission.canAskAgain}
        error={error}
        onAllow={() => void requestPermission()}
        onPaste={paste}
      />
    )
  }

  return <ScanCamera error={error} onPaste={paste} onScanned={onScanned} />
}

const styles = StyleSheet.create({
  /** The words sit right under the frame, the pill at the foot of the same dimmed half. */
  actions: { alignItems: 'center', gap: space.md },
  below: {
    backgroundColor: color.scrim,
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: space.page,
    paddingTop: visibleGap(space.group, 0, inkInset('rowTitle').above),
  },
  centred: { textAlign: 'center' },
  corner: { borderColor: color.white, height: CORNER, position: 'absolute', width: CORNER },
  bottomLeft: {
    borderBottomLeftRadius: FRAME_RADIUS,
    borderBottomWidth: BRACKET,
    borderLeftWidth: BRACKET,
    bottom: 0,
    left: 0,
  },
  bottomRight: {
    borderBottomRightRadius: FRAME_RADIUS,
    borderBottomWidth: BRACKET,
    borderRightWidth: BRACKET,
    bottom: 0,
    right: 0,
  },
  dark: { backgroundColor: color.ink, flex: 1 },
  dim: { backgroundColor: color.scrim, flex: 1 },
  disc: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: size.glass,
    justifyContent: 'center',
    width: size.glass,
  },
  frameRow: { flexDirection: 'row' },
  pill: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: space.sm,
    height: size.button,
    paddingHorizontal: space.group,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.page },
  topLeft: { borderLeftWidth: BRACKET, borderTopLeftRadius: FRAME_RADIUS, borderTopWidth: BRACKET, left: 0, top: 0 },
  topRight: {
    borderRightWidth: BRACKET,
    borderTopRightRadius: FRAME_RADIUS,
    borderTopWidth: BRACKET,
    right: 0,
    top: 0,
  },
  /** 12 between the two lines, measured from what you see, not from the line boxes. */
  words: { alignItems: 'center', gap: visibleGap(space.md, inkInset('rowTitle').below, inkInset('caption').above) },
})
