// Clean up, in two steps on one sheet: choose what goes, then read back what will happen and sign it.
// Empty accounts are safe and come preselected. Burning is final, so every junk token is chosen by hand.
import type { Address } from '@solana/kit'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { cleanupPlan, type CleanupPlan } from '@/features/barkley/data-access/cleanup-plan'
import { emptyAccounts, useTokenAccounts } from '@/features/barkley/data-access/use-token-accounts'
import { type CleanupResult, useCleanupWallet } from '@/features/barkley/data-access/use-wallet-actions'
import { GroupHead } from '@/features/barkley/ui/group-head'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { isWalletCancelled } from '@/features/barkley/util/wallet-errors'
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
}: {
  checked: boolean
  count: number
  onChange: (next: boolean) => void
}) {
  return (
    <View style={styles.group}>
      <GroupHead count={count} dot={QUIET_DOT} label="Empty accounts" />
      <View style={styles.box}>
        <View style={styles.boxText}>
          <AppText variant="rowTitle">{`Close ${count} empty ${count === 1 ? 'account' : 'accounts'}`}</AppText>
          <AppText color={color.muted} variant="caption">
            {`Safe. You get ${solBackText(count)} SOL back.`}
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
  /** Empty accounts the server reported; the chain is asked as well while the sheet is open. */
  serverEmptyCount: number
}

/** The review step: every token that is burned, with the exact amount, then what comes back. */
function ReviewLines({ plan, symbolOf }: { plan: CleanupPlan; symbolOf: (mint: string) => string }) {
  return (
    <View style={styles.review}>
      {plan.burn.map((account) => (
        <AppText key={account.account} variant="rowTitle">
          {burnLineText(symbolOf(account.mint), Number(account.rawAmount) / 10 ** account.decimals)}
        </AppText>
      ))}
      <AppText color={color.muted} variant="body">
        {cleanupPlanText(plan.burn.length, plan.closeEmpty.length, plan.skipped)}
      </AppText>
    </View>
  )
}

/** Mounted only while the sheet is open: a fresh choice every time, because the last one said nothing. */
function CleanupBody({ junk, onDone, owner, serverEmptyCount }: CleanupProps) {
  const [step, setStep] = useState<'choose' | 'review'>('choose')
  const [burnMints, setBurnMints] = useState<readonly string[]>([])
  const [closeEmpty, setCloseEmpty] = useState(true)
  const accounts = useTokenAccounts(owner, true)
  const cleanup = useCleanupWallet()

  const liveEmpty = accounts.data ? emptyAccounts(accounts.data).length : null
  const emptyCount = liveEmpty ?? (serverEmptyCount > 0 ? serverEmptyCount : null)
  const toClose = closeEmpty && emptyCount ? emptyCount : 0
  const nothing = burnMints.length === 0 && toClose === 0
  // Built from the accounts as the chain holds them now; exactly this is shown and then signed.
  const plan = accounts.data ? cleanupPlan(accounts.data, { burnMints, closeEmpty }, owner) : null
  const symbolOf = (mint: string) =>
    junk.find((token) => token.mint === mint)?.item.report?.symbol ?? shortAddress(mint)
  const error = cleanup.error && !isWalletCancelled(cleanup.error) ? formatError(cleanup.error) : null

  const review = () => {
    void accounts.refetch()
    setStep('review')
  }
  const run = () => {
    if (plan) cleanup.mutate(plan, { onSuccess: onDone })
  }

  if (step === 'review') {
    const ready = !!plan && !accounts.isFetching
    return (
      <>
        <SheetHead subtitle="Read it back, then sign." title="Clean up" />
        <SheetBody>
          {ready && plan ? (
            <ReviewLines plan={plan} symbolOf={symbolOf} />
          ) : accounts.error ? (
            <AppText color={color.high} variant="caption">
              {formatError(accounts.error)}
            </AppText>
          ) : (
            <AppText color={color.muted} variant="body">
              Reading your wallet.
            </AppText>
          )}
        </SheetBody>
        <SheetFoot>
          {error ? (
            <AppText color={color.high} variant="caption">
              {error}
            </AppText>
          ) : null}
          <Button
            disabled={!ready || plan.steps.length === 0}
            label="Sign in wallet"
            loading={cleanup.isPending}
            onPress={run}
          />
          <Button label="Back" onPress={() => setStep('choose')} variant="text" />
        </SheetFoot>
      </>
    )
  }

  return (
    <>
      <SheetHead subtitle="Choose what goes. Nothing happens without you." title="Clean up" />
      <SheetBody>
        {emptyCount ? <EmptyGroup checked={closeEmpty} count={emptyCount} onChange={setCloseEmpty} /> : null}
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
        <Button disabled={nothing} label="Review" onPress={review} />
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
