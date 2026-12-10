import { describe, expect, it, vi } from 'vitest'

import { createHoldingsReader, handleHoldings, type WalletHoldings } from '../src/solana/holdings'

const OWNER = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const RPC = 'https://rpc.test'

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
/** A distinct, valid-looking address per index. */
const fakeMint = (i: number) => `${BONK.slice(0, 41)}${BASE58[i % 58]}${BASE58[Math.floor(i / 58) % 58]}A`

const account = (mint: string, uiAmountString: string) => ({
  pubkey: 'x',
  account: { data: { parsed: { info: { mint, tokenAmount: { uiAmountString, decimals: 6 } } } } },
})

/** An RPC that answers per token program; `status` lets a test fail the first calls. */
function rpc(byProgram: Record<string, unknown[]>, statuses: number[] = []) {
  let call = 0
  const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
    const status = statuses[call++] ?? 200
    if (status !== 200) return new Response('{}', { status })
    const body = JSON.parse(String(init?.body)) as { params: [string, { programId: string }] }
    return new Response(JSON.stringify({ result: { value: byProgram[body.params[1].programId] ?? [] } }))
  })
  return fetchFn
}

const reader = (fetchFn: ReturnType<typeof rpc>, extra = {}) =>
  createHoldingsReader({ fetch: fetchFn as unknown as typeof fetch, rpcUrl: RPC, cache: new Map(), ...extra })

async function body(response: Response) {
  return ((await response.json()) as { data: WalletHoldings }).data
}

describe('wallet holdings via the proxy RPC (request K)', () => {
  it('sums accounts per token over Token and Token-2022, drops empty ones and sorts by amount', async () => {
    const fetchFn = rpc({
      [TOKEN]: [account(BONK, '1000.5'), account(BONK, '500'), account(JUP, '0'), account(JUP, '2.25')],
      [TOKEN_2022]: [account(PYUSD, '12000')],
    })
    const data = await body(await handleHoldings(reader(fetchFn), OWNER))
    expect(data).toEqual({
      owner: OWNER,
      items: [
        { mint: PYUSD, amount: 12_000 },
        { mint: BONK, amount: 1_500.5 },
        { mint: JUP, amount: 2.25 },
      ],
      truncated: false,
    })
    const programs = fetchFn.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).params[1].programId)
    expect(programs.sort()).toEqual([TOKEN, TOKEN_2022].sort())
    expect(JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body))).toMatchObject({
      method: 'getTokenAccountsByOwner',
      params: [OWNER, expect.anything(), { encoding: 'jsonParsed' }],
    })
  })

  it('returns at most 100 tokens and says when it cut the list', async () => {
    const many = Array.from({ length: 130 }, (_, i) => account(fakeMint(i), String(i + 1)))
    const data = await body(await handleHoldings(reader(rpc({ [TOKEN]: many })), OWNER))
    expect(data.items).toHaveLength(100)
    expect(data.truncated).toBe(true)
    expect(data.items[0]?.amount).toBe(130)
  })

  it('skips malformed entries instead of failing the whole wallet', async () => {
    const junk = [{ account: null }, account('not-an-address', '5'), account(BONK, 'abc'), account(JUP, '3')]
    const data = await body(await handleHoldings(reader(rpc({ [TOKEN]: junk })), OWNER))
    expect(data.items).toEqual([{ mint: JUP, amount: 3 }])
  })

  it('rejects an invalid owner with 400 and calls no RPC', async () => {
    const fetchFn = rpc({})
    expect((await handleHoldings(reader(fetchFn), 'nope')).status).toBe(400)
    expect((await handleHoldings(reader(fetchFn), null)).status).toBe(400)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('retries a rate limit once, then answers (demo safety)', async () => {
    const fetchFn = rpc({ [TOKEN]: [account(BONK, '1')] }, [429])
    const response = await handleHoldings(reader(fetchFn), OWNER)
    expect(response.status).toBe(200)
    expect(fetchFn).toHaveBeenCalledTimes(3)
  })

  it('answers 502 with a friendly message when the RPC keeps failing', async () => {
    const response = await handleHoldings(reader(rpc({}, [503, 503, 503, 503])), OWNER)
    expect(response.status).toBe(502)
    expect(((await response.json()) as { error: string }).error).toMatch(/wallet/i)
  })

  it('never logs the RPC URL (it contains the API key) or the wallet address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const leaky = vi.fn(async () => {
      throw new TypeError('Invalid URL: https://rpc.test/?api-key=SECRET')
    })
    await handleHoldings(reader(leaky as unknown as ReturnType<typeof rpc>), OWNER)
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).not.toContain('SECRET')
    expect(logged).not.toContain(OWNER)
    log.mockRestore()
  })

  it('answers 502 instead of parsing a giant answer (spam-heavy wallets)', async () => {
    const fetchFn = rpc({ [TOKEN]: Array.from({ length: 50 }, () => account(BONK, '1')) })
    const response = await handleHoldings(reader(fetchFn, { maxBytes: 1_000 }), OWNER)
    expect(response.status).toBe(502)
  })

  it('caches a wallet for a short while, so reopening the screen costs no RPC calls', async () => {
    const fetchFn = rpc({ [TOKEN]: [account(BONK, '1')] })
    const read = reader(fetchFn)
    await handleHoldings(read, OWNER)
    await handleHoldings(read, OWNER)
    expect(fetchFn).toHaveBeenCalledTimes(2) // one call per token program, once
  })
})
