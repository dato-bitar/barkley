// The wallet's token accounts straight from the chain, read right before an action is built.
// Burning needs the exact base units and closing needs the account address, and both must be current:
// a stale balance would make the wallet reject the transaction. Works from the phone (API-REQUESTS K).
import { address, type Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { isClosable } from '@/features/barkley/data-access/cleanup-plan'
import { TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from '@/features/barkley/data-access/token-instructions'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

export interface TokenAccount {
  account: Address
  /** Token or Token-2022: every instruction must go to the program that owns this account. */
  programId: Address
  mint: Address
  /** Base units, exactly as the chain stores them. */
  rawAmount: bigint
  decimals: number
  delegate: Address | null
  /** Base units the delegate may spend. */
  delegatedAmount: bigint
  /** A frozen account can be neither burned from nor closed. */
  frozen: boolean
  /** Wrapped SOL: never junk, and closing it would unwrap it. */
  native: boolean
  /** Token-2022 extension names; some of them stop an account from being closed. */
  extensions: string[]
  /** Transfer fees still held in the account (Token-2022); while above zero it cannot be closed. */
  withheld: bigint
}

interface ParsedEntry {
  pubkey?: unknown
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: unknown
          tokenAmount?: { amount?: unknown; decimals?: unknown }
          delegate?: unknown
          delegatedAmount?: { amount?: unknown }
          state?: unknown
          isNative?: unknown
          extensions?: unknown
        }
      }
    }
  }
}

/** Base units, or null when the chain sent something that is not a whole number. */
function units(value: unknown): bigint | null {
  return typeof value === 'string' && /^\d+$/.test(value) ? BigInt(value) : null
}

interface ParsedExtension {
  extension?: unknown
  state?: { withheldAmount?: unknown }
}

function extensionsOf(value: unknown): { names: string[]; withheld: bigint } {
  const list = Array.isArray(value) ? (value as ParsedExtension[]) : []
  const names = list.flatMap((entry) => (typeof entry?.extension === 'string' ? [entry.extension] : []))
  const fees = list.find((entry) => entry?.extension === 'transferFeeAmount')
  // An unreadable fee amount counts as held: then the account is left alone rather than failing on chain.
  const withheld = fees ? (units(fees.state?.withheldAmount) ?? 1n) : 0n
  return { names, withheld }
}

function toAddress(value: unknown): Address | null {
  try {
    return typeof value === 'string' && value.length > 0 ? address(value) : null
  } catch {
    return null
  }
}

function accountOf(entry: unknown, programId: Address): TokenAccount | null {
  const { account, pubkey } = (entry as ParsedEntry | null) ?? {}
  const info = account?.data?.parsed?.info
  const self = toAddress(pubkey)
  const mint = toAddress(info?.mint)
  // A balance that cannot be read is skipped: read as zero, the account would look empty and be closed.
  const rawAmount = units(info?.tokenAmount?.amount)
  if (!self || !mint || rawAmount === null) return null
  const { names, withheld } = extensionsOf(info?.extensions)
  return {
    account: self,
    decimals: typeof info?.tokenAmount?.decimals === 'number' ? info.tokenAmount.decimals : 0,
    delegate: toAddress(info?.delegate),
    delegatedAmount: units(info?.delegatedAmount?.amount) ?? 0n,
    extensions: names,
    frozen: info?.state === 'frozen',
    mint,
    native: info?.isNative === true,
    programId,
    rawAmount,
    withheld,
  }
}

/** Every token account of the wallet, from both token programs. Empty accounts are kept: Clean up closes them. */
export async function fetchTokenAccounts(owner: Address): Promise<TokenAccount[]> {
  const programs = [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]
  const answers = await Promise.all(
    programs.map((programId) =>
      mainnetRpc.getTokenAccountsByOwner(owner, { programId }, { encoding: 'jsonParsed' }).send(),
    ),
  )
  return answers.flatMap(({ value }, at) =>
    (value as unknown[]).flatMap((entry) => {
      const account = accountOf(entry, programs[at] as Address)
      return account ? [account] : []
    }),
  )
}

/** Only fetched while a sheet that acts on these accounts is open; it is a direct call to the public RPC. */
export function useTokenAccounts(owner: Address | null, enabled: boolean) {
  return useQuery({
    enabled: !!owner && enabled,
    queryFn: () => fetchTokenAccounts(owner as Address),
    queryKey: ['barkley', 'token-accounts', owner],
    staleTime: 10_000,
  })
}

/** The accounts with nothing in them that the chain lets us close: closing one pays its rent back. */
export function emptyAccounts(accounts: readonly TokenAccount[]): TokenAccount[] {
  return accounts.filter((account) => account.rawAmount === 0n && isClosable(account))
}
