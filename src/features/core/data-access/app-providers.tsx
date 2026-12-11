import { AtkinsonHyperlegibleMono_500Medium } from '@expo-google-fonts/atkinson-hyperlegible-mono/500Medium'
import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium'
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold'
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold'
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import type { AppIdentity } from '@wallet-ui/react-native-kit'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { HeroUINativeProvider } from 'heroui-native/provider'
import { useFonts } from 'expo-font'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { PropsWithChildren, ReactNode } from 'react'

import { ClusterProvider, useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { persistOptions, queryClient } from '@/features/core/data-access/query-client'
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'

const identity: AppIdentity = { name: 'Barkley', uri: 'barkley://barkley' }
const clusterConfig = createClusterProps()

// Each font file is imported on its own; the package entry would pull every weight into the app.
const FONT_FILES = {
  AtkinsonHyperlegibleMono_500Medium,
  Gabarito_500Medium,
  Gabarito_600SemiBold,
  Gabarito_700Bold,
  Gabarito_800ExtraBold,
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [fontsLoaded, fontError] = useFonts(FONT_FILES)
  // Until the fonts are there the native splash stays; a font error falls back to the system font instead of blocking.
  if (!fontsLoaded && !fontError) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false } }}>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <ClusterProvider store={clusterConfig.store}>
            <AppWalletProviders>{children}</AppWalletProviders>
          </ClusterProvider>
        </PersistQueryClientProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  )
}

function AppWalletProviders({ children }: PropsWithChildren) {
  const { cluster } = useAppCluster()

  return (
    <MobileWalletProvider cluster={cluster} identity={identity}>
      <View className="flex-1 bg-white dark:bg-black">
        {children}
        <ShellUiThemeStatusBar />
      </View>
    </MobileWalletProvider>
  )
}
