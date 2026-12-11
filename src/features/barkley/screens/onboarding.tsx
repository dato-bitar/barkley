// The first launch: welcome, one wallet signature, the alerts question, the first result. It lies over the app,
// so the start page loads behind it and is ready when it fades away. Shown once; `welcomeSeen` remembers it.
import { type Href, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { BackHandler, StyleSheet } from 'react-native'
import Animated, { FadeIn, FadeInRight, FadeOut, FadeOutLeft } from 'react-native-reanimated'

import { readPushPermission, requestPushPermission } from '@/features/barkley/data-access/push-permission'
import { setAlertsAsked, setWelcomeSeen, useWelcomeSeen } from '@/features/barkley/data-access/local-store'
import { GuardStep } from '@/features/barkley/screens/onboarding-guard'
import { AlertsStep, WelcomeStep } from '@/features/barkley/screens/onboarding-steps'
import { useGuardSignIn } from '@/features/barkley/screens/wallet-session'
import { type OnboardingStep, stepAfterConnect } from '@/features/barkley/util/onboarding-view'
import { walletConnectErrorText } from '@/features/barkley/util/wallet-errors'
import { color, motion } from '@/features/ui/theme'

/** Forward is a short slide with a fade (Material's shared axis); the way out is a fade onto the page behind. */
const STEP_IN = FadeInRight.duration(motion.page)
const STEP_OUT = FadeOutLeft.duration(motion.page)
const DONE = FadeOut.duration(motion.page)

function Flow() {
  const router = useRouter()
  const { account, signIn } = useGuardSignIn()
  const [step, setStep] = useState<OnboardingStep>('welcome')
  const [asking, setAsking] = useState(false)

  const finish = (route?: Href) => {
    if (route) router.navigate(route)
    setWelcomeSeen(true)
  }

  const connect = () => {
    // Read after the signature, not at the tap: the answer decides whether the alerts question comes.
    const next = () => void readPushPermission().then((status) => setStep(stepAfterConnect(status)))
    if (account) {
      next()
      return
    }
    signIn.mutate(undefined, { onSuccess: next })
  }

  const allow = () => {
    setAlertsAsked()
    setAsking(true)
    // Yes, no or the settings page: the result comes next either way; the Alerts tab can still switch it on.
    void requestPushPermission()
      .catch(() => false)
      .finally(() => {
        setAsking(false)
        setStep('guard')
      })
  }

  const notNow = () => {
    setAlertsAsked()
    setStep('guard')
  }

  // Back on the first step leaves the app as usual; later it means "not now", not a step back into the wallet.
  useEffect(() => {
    if (step === 'welcome') return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'alerts') {
        setAlertsAsked()
        setStep('guard')
      } else {
        setWelcomeSeen(true)
      }
      return true
    })
    return () => subscription.remove()
  }, [step])

  return (
    <Animated.View exiting={DONE} style={[StyleSheet.absoluteFill, styles.cover]}>
      <Animated.View
        entering={step === 'welcome' ? FadeIn.duration(motion.page) : STEP_IN}
        exiting={STEP_OUT}
        key={step}
        style={StyleSheet.absoluteFill}
      >
        {step === 'welcome' ? (
          <WelcomeStep
            connecting={signIn.isPending}
            error={signIn.error ? walletConnectErrorText(signIn.error) : null}
            onConnect={connect}
            onSkip={() => finish()}
          />
        ) : step === 'alerts' ? (
          <AlertsStep asking={asking} onAllow={allow} onSkip={notNow} />
        ) : (
          <GuardStep onCheck={() => finish()} onWallet={() => finish('/wallet' as Href)} />
        )}
      </Animated.View>
    </Animated.View>
  )
}

export function Onboarding() {
  const seen = useWelcomeSeen()
  return seen ? null : <Flow />
}

const styles = StyleSheet.create({
  cover: { backgroundColor: color.paper },
})
