// Revoke: which token accounts somebody else may spend from, by how much, and by whom. Everything is
// ticked when the sheet opens, because there is no good reason to leave an approval standing.
import type { Address } from '@solana/kit'
import { useState } from 'react'

import type { TokenApproval } from '@/features/barkley/data-access/holdings'
import { useRevokeApprovals } from '@/features/barkley/data-access/use-wallet-actions'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { isWalletCancelled, walletActionErrorText } from '@/features/barkley/util/wallet-errors'
import { delegateText, revokeSkippedText } from '@/features/barkley/util/wallet-view'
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
import { color } from '@/features/ui/theme'
import { formatError } from '@/features/wallet/util/format-error'

interface RevokeProps {
  /** One open approval per token account, exactly as the server listed them. */
  approvals: readonly TokenApproval[]
  onClose: () => void
  /** Called after the wallet signed, so the page reads the approvals again. */
  onDone: () => void
  owner: Address
  /** The ticker for a mint, when the batch knew it. */
  symbolOf: (mint: string) => string | null
}

/** Mounted only while the sheet is open, so every run starts with everything ticked and no old error. */
function RevokeBody({ approvals, onClose, onDone, owner, symbolOf }: RevokeProps) {
  const [chosen, setChosen] = useState<readonly string[]>(() => approvals.map((approval) => approval.tokenAccount))
  const revoke = useRevokeApprovals(owner)

  const toggle = (account: string, on: boolean) =>
    setChosen((before) => (on ? [...before, account] : before.filter((item) => item !== account)))

  const selected = approvals.filter((approval) => chosen.includes(approval.tokenAccount))
  const done = revoke.data
  const partly = done && (done.failure !== null || done.skipped > 0) ? done : null
  const error = partly
    ? [
        `${partly.revoked} of ${selected.length} revoked.`,
        partly.skipped > 0 ? revokeSkippedText(partly.skipped) : null,
        partly.failure !== null ? (walletActionErrorText(partly.failure) ?? formatError(partly.failure)) : null,
      ]
        .filter((part) => part !== null)
        .join(' ')
    : revoke.error && !isWalletCancelled(revoke.error)
      ? (walletActionErrorText(revoke.error) ?? formatError(revoke.error))
      : null

  const run = () =>
    revoke.mutate(selected, {
      onSuccess: (result) => {
        onDone()
        // Half done: the page reads the wallet again, and the sheet stays to say what is left.
        if (result.failure === null && result.skipped === 0) onClose()
      },
    })

  return (
    <>
      <SheetHead subtitle="These tokens can be moved without your signature." title="Revoke permissions" />
      <SheetBody>
        <Rows>
          {approvals.map((approval) => {
            const name = symbolOf(approval.mint) ?? shortAddress(approval.mint)
            return (
              <Row
                key={approval.tokenAccount}
                leading={<TokenAvatar size={40} symbol={symbolOf(approval.mint) ?? undefined} />}
                subtitle={delegateText(approval)}
                title={name}
                trailing={
                  <Checkbox
                    checked={chosen.includes(approval.tokenAccount)}
                    label={`Revoke ${name}`}
                    onChange={(on) => toggle(approval.tokenAccount, on)}
                  />
                }
              />
            )
          })}
        </Rows>
      </SheetBody>
      <SheetFoot>
        <AppText color={color.muted} variant="caption">
          Revoking moves nothing and costs a tiny network fee.
        </AppText>
        {error ? (
          <AppText color={color.high} variant="caption">
            {error}
          </AppText>
        ) : null}
        <Button
          disabled={selected.length === 0}
          label={`Revoke ${selected.length}`}
          loading={revoke.isPending}
          onPress={run}
          variant="danger"
        />
      </SheetFoot>
    </>
  )
}

export function WalletRevokeSheet({ open, ...props }: RevokeProps & { open: boolean }) {
  return (
    <BottomSheet onClose={props.onClose} open={open}>
      {open ? <RevokeBody {...props} /> : null}
    </BottomSheet>
  )
}
