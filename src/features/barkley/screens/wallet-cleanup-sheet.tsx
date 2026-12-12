// Clean up, in two steps on one sheet: choose what goes, then read back what will happen and sign it.
// Empty accounts are safe and come preselected. Burning is final, so every junk token is chosen by hand.
import type { Address } from '@solana/kit'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import {
  cleanupPlan,
  type CleanupPlan,
  emptyAccountsSolBack,
  isClosable,
  stepsSolBack,
  type WalletAccounts,
} from '@/features/barkley/data-access/cleanup-plan'
import { type CleanupResult, useCleanupWallet } from '@/features/barkley/data-access/use-wallet-actions'
import { GroupHead } from '@/features/barkley/ui/group-head'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { isWalletCancelled, walletActionErrorText } from '@/features/barkley/util/wallet-errors'
import {
  burnLineText,
  cleanupPlanText,
  junkNote,
  solBackText,
  type WalletToken,
} from '@/features/barkley/util/wallet-view'
import {
  AppText,
  BottomSheet,
  Button,
  Checkbox,
  Row,
  Rows,
  SheetBody,
  SheetFoot,
  SheetHead,
  TokenAvatar,
} from '@/features/ui'
import { color, radius, space } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

/** Measured from the design: the safe row and the red note are softer than a card. */
const BOX_RADIUS = 18
const NOTE_RADIUS = radius.md
/** Grey, because an empty account is a chore and the dot only groups. */
const QUIET_DOT = '#B9B5AB'

function EmptyGroup({
  checked,
  count,
  onChange,
  solBack,
}: {
  checked: boolean
  count: number
  onChange: (next: boolean) => void
  /** The rent these accounts pay back, exactly as the server priced it. */
  solBack: { exact: boolean; solBack: number }
}) {
  return (
    <View style={styles.group}>
      <GroupHead count={count} dot={QUIET_DOT} label="Empty accounts" />
      <View style={styles.box}>
        <View style={styles.boxText}>
          <AppText variant="rowTitle">{`Close ${count} empty ${count === 1 ? 'account' : 'accounts'}`}</AppText>
          <AppText color={color.muted} variant="caption">
            {`Safe. You get ${solBackText(solBack.solBack, solBack.exact)} SOL back.`}
          </AppText>
        </View>
        <Checkbox checked={checked} label="Close the empty accounts" onChange={onChange} />
      </View>
    </View>
  )
}

function JunkGroup({
  chosen,
  junk,
  onToggle,
}: {
  chosen: readonly string[]
  junk: readonly WalletToken[]
  onToggle: (mint: string, on: boolean) => void
}) {
  return (
    <View style={styles.group}>
      <GroupHead count={junk.length} dot={color.high} label="Junk tokens" />
      <Rows>
        {junk.map((token) => {
          const name = token.item.report?.symbol ?? shortAddress(token.mint)
          return (
            <Row
              key={token.mint}
              leading={
                <TokenAvatar
                  size={40}
                  symbol={token.item.report?.symbol ?? undefined}
                  uri={token.item.report?.imageUrl ?? undefined}
                />
              }
              subtitle={junkNote(token)}
              title={name}
              trailing={
                <Checkbox
                  checked={chosen.includes(token.mint)}
                  label={`Burn ${name}`}
                  onChange={(on) => onToggle(token.mint, on)}
                />
              }
            />
          )
        })}
      </Rows>
    </View>
  )
}

interface CleanupProps {
  junk: readonly WalletToken[]
  onClose: () => void
  /** Called once the wallet signed, so the page can show the done screen and read the wallet again. */
  onDone: (result: CleanupResult) => void
  owner: Address
  /** The tokens and the empty accounts as the server listed them (API.md, `GET /v1/holdings`). */
  wallet: WalletAccounts
}

/** The review step: every token that is burned, with the exact amount, then what comes back. */
function ReviewLines({ plan, symbolOf }: { plan: CleanupPlan; symbolOf: (mint: string) => string }) {
  const { exact, solBack } = stepsSolBack(plan.steps)
  return (
    <View style={styles.review}>
      {plan.burn.map((target) => (
        <AppText key={target.account} variant="rowTitle">
          {burnLineText(symbolOf(target.mint), target.amount)}
        </AppText>
      ))}
      <AppText color={color.muted} variant="body">
        {cleanupPlanText({
          burn: plan.burn.length,
          emptyClose: plan.closeEmpty.length,
          exact,
          skipped: plan.skipped,
          solBack,
        })}
      </AppText>
    </View>
  )
}

/** Mounted only while the sheet is open: a fresh choice every time, because the last one said nothing. */
function CleanupBody({ junk, onDone, owner, wallet }: CleanupProps) {
  const [step, setStep] = useState<'choose' | 'review'>('choose')
  const [burnMints, setBurnMints] = useState<readonly string[]>([])
  const [closeEmpty, setCloseEmpty] = useState(true)
  const cleanup = useCleanupWallet(owner)

  // Only the accounts the token program would let us close are offered, and the server decided that.
  const emptyCount = wallet.emptyAccounts.filter(isClosable).length
  const emptyBack = emptyAccountsSolBack(wallet.emptyAccounts)
  const nothing = burnMints.length === 0 && !(closeEmpty && emptyCount > 0)
  // Built from the wallet the page already read; exactly this is shown, simulated and then signed.
  const plan = cleanupPlan(wallet, { burnMints, closeEmpty }, owner)
  const symbolOf = (mint: string) =>
    junk.find((token) => token.mint === mint)?.item.report?.symbol ?? shortAddress(mint)
  const error =
    cleanup.error && !isWalletCancelled(cleanup.error)
      ? (walletActionErrorText(cleanup.error) ?? formatError(cleanup.error))
      : null

  const run = () => cleanup.mutate(plan, { onSuccess: onDone })

  if (step === 'review') {
    return (
      <>
        <SheetHead subtitle="Read it back, then sign." title="Clean up" />
        <SheetBody>
          <ReviewLines plan={plan} symbolOf={symbolOf} />
        </SheetBody>
        <SheetFoot>
          {error ? (
            <AppText color={color.high} variant="caption">
              {error}
            </AppText>
          ) : null}
          <Button disabled={plan.steps.length === 0} label="Sign in wallet" loading={cleanup.isPending} onPress={run} />
          <Button label="Back" onPress={() => setStep('choose')} variant="text" />
        </SheetFoot>
      </>
    )
  }

  return (
    <>
      <SheetHead subtitle="Choose what goes. Nothing happens without you." title="Clean up" />
      <SheetBody>
        {emptyCount > 0 ? (
          <EmptyGroup checked={closeEmpty} count={emptyCount} onChange={setCloseEmpty} solBack={emptyBack} />
        ) : null}
        {junk.length > 0 ? (
          <JunkGroup
            chosen={burnMints}
            junk={junk}
            onToggle={(mint, on) =>
              setBurnMints((before) => (on ? [...before, mint] : before.filter((item) => item !== mint)))
            }
          />
        ) : null}
      </SheetBody>
      <SheetFoot>
        {burnMints.length > 0 ? (
          <View style={styles.note}>
            <AppText color={color.high} variant="label">
              Burning destroys these tokens forever.
            </AppText>
          </View>
        ) : null}
        <Button disabled={nothing} label="Review" onPress={() => setStep('review')} />
      </SheetFoot>
    </>
  )
}

export function WalletCleanupSheet({ open, ...props }: CleanupProps & { open: boolean }) {
  return (
    <BottomSheet onClose={props.onClose} open={open}>
      {open ? <CleanupBody {...props} /> : null}
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    backgroundColor: color.surface,
    borderRadius: BOX_RADIUS,
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
  },
  boxText: { flex: 1, gap: 2, minWidth: 0 },
  group: { gap: space.md },
  note: { backgroundColor: color.highSoft, borderRadius: NOTE_RADIUS, padding: space.md },
  review: { gap: space.sm },
})
