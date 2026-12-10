// Nothing here, or something went wrong: Barkley in a circle, one statement, one way on.
import { StyleSheet, View } from 'react-native'

import { BarkleyHead } from '@/features/ui/barkley'
import type { BarkleyPose } from '@/features/ui/barkley-art'
import { Button } from '@/features/ui/button'
import { AppText } from '@/features/ui/primitives'
import { color, size, space } from '@/features/ui/theme'

export function EmptyState({
  action,
  pose = 'sleep',
  text,
  title,
}: {
  action?: { label: string; onPress: () => void }
  pose?: BarkleyPose
  text?: string
  title: string
}) {
  return (
    <View style={styles.wrap}>
      <BarkleyHead pose={pose} size={size.barkleyCircle} />
      <AppText color={color.ink} style={styles.centered} variant="name">
        {title}
      </AppText>
      {text ? (
        <AppText color={color.muted} style={styles.centered} variant="body">
          {text}
        </AppText>
      ) : null}
      {action ? <Button fullWidth={false} label={action.label} onPress={action.onPress} variant="secondary" /> : null}
    </View>
  )
}

export function ErrorState({
  onRetry,
  retryLabel = 'Try again',
  text,
  title = 'Something went wrong',
}: {
  onRetry?: () => void
  retryLabel?: string
  text?: string
  title?: string
}) {
  return (
    <EmptyState
      action={onRetry ? { label: retryLabel, onPress: onRetry } : undefined}
      pose="confused"
      text={text}
      title={title}
    />
  )
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  wrap: { alignItems: 'center', gap: space.lg, padding: space.page },
})
