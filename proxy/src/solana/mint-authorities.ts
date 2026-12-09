// CoinGecko often has no mint/freeze authority data (e.g. for Token-2022 tokens like PYUSD).
// When it is missing, read it straight from the Solana mint account via JSON-RPC.
import type { CoinGeckoClient } from '../coingecko/client'
import type { TokenInfoAttributes } from '../risk/types'

const TOKEN_PROGRAMS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // Token-2022
])
const RPC_TIMEOUT_MS = 5_000
const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX = 500

export interface MintAuthorities {
  mintAuthority: boolean
  freezeAuthority: boolean
}

export type MintAuthorityReader = (mint: string) => Promise<MintAuthorities | null>

export interface ReaderOptions {
  fetch: typeof fetch
  rpcUrl: string
  cache?: Map<string, { expiresAt: number; value: MintAuthorities | null }>
}

interface ParsedMintAccount {
  result?: {
    value?: {
      owner?: string
      data?: { parsed?: { type?: string; info?: { mintAuthority?: string | null; freezeAuthority?: string | null } } }
    } | null
  }
}

function parseAuthorities(body: ParsedMintAccount): MintAuthorities | null {
  const account = body.result?.value
  const parsed = account?.data?.parsed
  if (!account?.owner || !TOKEN_PROGRAMS.has(account.owner) || parsed?.type !== 'mint' || !parsed.info) return null
  const { mintAuthority, freezeAuthority } = parsed.info
  if (mintAuthority === undefined || freezeAuthority === undefined) return null
  return { mintAuthority: mintAuthority !== null, freezeAuthority: freezeAuthority !== null }
}

export function createMintAuthorityReader(options: ReaderOptions): MintAuthorityReader {
  return async (mint) => {
    const cached = options.cache?.get(mint)
    if (cached && cached.expiresAt > Date.now()) return cached.value
    let value: MintAuthorities | null = null
    try {
      const response = await options.fetch(options.rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getAccountInfo',
          params: [mint, { encoding: 'jsonParsed' }],
        }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      })
      if (!response.ok) return null // do not cache outages
      value = parseAuthorities((await response.json()) as ParsedMintAccount)
    } catch {
      return null // the chain lookup is a bonus; the report still works without it
    }
    if (options.cache) {
      if (options.cache.size >= CACHE_MAX) options.cache.delete(options.cache.keys().next().value as string)
      options.cache.set(mint, { expiresAt: Date.now() + CACHE_TTL_MS, value })
    }
    return value
  }
}

const isKnown = (value: string | null | undefined): boolean => value === 'yes' || value === 'no'

/** Fills missing authority fields from the chain; returns a new object and never overwrites CoinGecko's own answer. */
export async function withChainAuthorities(
  info: TokenInfoAttributes,
  read: MintAuthorityReader,
): Promise<TokenInfoAttributes> {
  if (isKnown(info.mint_authority) && isKnown(info.freeze_authority)) return info
  const chain = await read(info.address)
  if (!chain) return info
  return {
    ...info,
    mint_authority: isKnown(info.mint_authority) ? info.mint_authority : chain.mintAuthority ? 'yes' : 'no',
    freeze_authority: isKnown(info.freeze_authority) ? info.freeze_authority : chain.freezeAuthority ? 'yes' : 'no',
  }
}

/** Decorates a CoinGecko client so every token info carries authority data whenever the chain can provide it. */
export function withMintAuthorityFallback(client: CoinGeckoClient, read: MintAuthorityReader): CoinGeckoClient {
  return { ...client, tokenInfo: async (mint) => withChainAuthorities(await client.tokenInfo(mint), read) }
}
