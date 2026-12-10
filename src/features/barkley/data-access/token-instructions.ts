// The three SPL Token instructions the Wallet page sends: revoke an approval, burn a junk token, close its account.
// Written out by hand (tag byte plus accounts) instead of pulling in a token program package: these three layouts
// are identical in SPL Token and Token-2022, so the only difference is which program id the account belongs to.
import { AccountRole, address, getU64Encoder, type Address, type Instruction } from '@solana/kit'

export const TOKEN_PROGRAM = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
export const TOKEN_2022_PROGRAM = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')

/** Instruction tags from the SPL Token program's enum (Revoke = 5, Burn = 8, CloseAccount = 9). */
const REVOKE = 5
const BURN = 8
const CLOSE_ACCOUNT = 9

/** A wallet app will not sign an endless list; one transaction also has a size limit. */
export const INSTRUCTIONS_PER_TRANSACTION = 8

const u64 = getU64Encoder()

interface AccountRef {
  /** The token account itself, not the mint. */
  account: Address
  owner: Address
  /** Token or Token-2022, whichever program owns this account. */
  programId: Address
}

/** Takes back an approval: nobody but you can move this account's tokens again. Moves no tokens. */
export function revokeInstruction({ account, owner, programId }: AccountRef): Instruction {
  return {
    accounts: [
      { address: account, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ],
    data: new Uint8Array([REVOKE]),
    programAddress: programId,
  }
}

/** Destroys `amount` base units of a token, forever. The mint is written to, because its supply shrinks. */
export function burnInstruction({
  account,
  amount,
  mint,
  owner,
  programId,
}: AccountRef & { amount: bigint; mint: Address }): Instruction {
  if (amount <= 0n) throw new Error('Nothing to burn in this token account.')
  const data = new Uint8Array(1 + 8)
  data[0] = BURN
  data.set(u64.encode(amount), 1)
  return {
    accounts: [
      { address: account, role: AccountRole.WRITABLE },
      { address: mint, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ],
    data,
    programAddress: programId,
  }
}

/** Closes an empty token account and pays its rent back to the owner. Fails if any tokens are left. */
export function closeAccountInstruction({ account, owner, programId }: AccountRef): Instruction {
  return {
    accounts: [
      { address: account, role: AccountRole.WRITABLE },
      // Destination of the rent: the owner's own wallet.
      { address: owner, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ],
    data: new Uint8Array([CLOSE_ACCOUNT]),
    programAddress: programId,
  }
}

/**
 * Splits the work into transactions the wallet can sign, in the order it was given. A step is never
 * broken apart: a burn and the close of the same account belong in one transaction or in none.
 */
export function chunkSteps<T extends { instructions: readonly Instruction[] }>(
  steps: readonly T[],
  size = INSTRUCTIONS_PER_TRANSACTION,
): T[][] {
  const groups: T[][] = []
  for (const step of steps) {
    const last = groups.at(-1)
    const used = last?.reduce((sum, item) => sum + item.instructions.length, 0) ?? 0
    if (last && used + step.instructions.length <= size) last.push(step)
    else groups.push([step])
  }
  return groups
}
