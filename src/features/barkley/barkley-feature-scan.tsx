import { CameraView, useCameraPermissions } from 'expo-camera'
import { type Href, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'

import { parseTokenInput } from '@/features/barkley/util/parse-token-input'

export function BarkleyFeatureScan() {
  const router = useRouter()
  const [permission, requestPermission] = useCameraPermissions()
  const [hint, setHint] = useState('Point the camera at a token QR code or a link.')
  const handled = useRef(false)

  if (!permission) return <View className="flex-1 bg-black" />

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white p-6 dark:bg-black">
        <Text className="text-center text-base text-neutral-700 dark:text-neutral-200">
          Barkley needs the camera to read QR codes. Nothing is recorded or uploaded.
        </Text>
        <Button onPress={() => void requestPermission()}>Allow camera</Button>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        facing="back"
        onBarcodeScanned={({ data }) => {
          if (handled.current) return
          const mint = parseTokenInput(data)
          if (!mint) {
            setHint('That QR code has no Solana token address. Try another one.')
            return
          }
          handled.current = true
          router.replace(`/token/${mint}` as Href)
        }}
        style={{ flex: 1 }}
      />
      <View className="absolute bottom-10 left-6 right-6 rounded-xl bg-black/70 p-4">
        <Text className="text-center text-base text-white">{hint}</Text>
      </View>
    </View>
  )
}
