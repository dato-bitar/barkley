// Revoke: which token accounts somebody else may spend from, by how much, and by whom. Everything is
// ticked when the sheet opens, because there is no good reason to leave an approval standing.
import type { Address } from '@solana/kit'
import { useState } from 'react'

import type { TokenApproval } from '@/features/barkley/data-access/holdings'
import { useRevokeApprovals } from '@/features/barkley/data-access/use-wallet-actions'
import { shortAddress } from '@/features/barkley/ui/risk-style'
import { isWalletCancelled } from '@/features/barkley/util/wallet-errors'
import { delegateText } from '@/features/barkley/util/wallet-view'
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
  delegations: readonly TokenApproval[]
  onClose: () => void
  /** Called after the wallet signed, so the page reads the approvals again. */
  onDone: () => void
  owner: Address
  /** The ticker for a mint, when the batch knew it. */
  symbolOf: (mint: string) => string | null
}

/** Mounted only while the sheet is open, so every run starts with everything ticked and no old error. */
function RevokeBody({ delegations, onClose, onDone, owner, symbolOf }: RevokeProps) {
  const [chosen, setChosen] = useState<readonly string[]>(() => delegations.map((approval) => approval.account))
  const revoke = useRevokeApprovals(owner)

  const toggle = (account: string, on: boolean) =>
    setChosen((before) => (on ? [...before, account] : before.filter((item) => item !== account)))

  const selected = delegations.filter((approval) => chosen.includes(approval.account))
  const partly = revoke.data?.failure ? revoke.data : null
  const error = partly
    ? `${partly.revoked} of ${selected.length} revoked. ${formatError(partly.failure)}`
    : revoke.error && !isWalletCancelled(revoke.error)
      ? formatError(revoke.error)
      : null

  const run = () =>
    revoke.mutate(selected, {
      onSuccess: (result) => {
        onDone()
        // Half done: the page reads the wallet again, and the sheet stays to say what is left.
        if (!result.failure) onClose()
      },
    })

  return (
    <>
      <SheetHead subtitle="These tokens can be moved without your signature." title="Revoke permissions" />
      <SheetBody>
        <Rows>
          {delegations.map((approval) => {
            const name = symbolOf(approval.mint) ?? shortAddress(approval.mint)
            return (
              <Row
                key={approval.account}
                leading={<TokenAvatar size={40} symbol={symbolOf(approval.mint) ?? undefined} />}
                subtitle={delegateText(approval)}
                title={name}
                trailing={
                  <Checkbox
                    checked={chosen.includes(approval.account)}
                    label={`Revoke ${name}`}
                    onChange={(on) => toggle(approval.account, on)}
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
