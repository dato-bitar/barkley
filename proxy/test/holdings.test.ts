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

const TOKEN_ACCOUNT = '7UX2i7SucgLMQcfZ75s3VXmZZY4YRUyJN9X1RgfMoDUi'
const DRAINER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
// u64::MAX in base units: what "approve unlimited" writes on chain.
const U64_MAX = '18446744073709551615'

interface Delegation {
  delegate: string
  amount: string
  raw?: string
}

const account = (
  mint: string,
  uiAmountString: string,
  delegation?: Delegation,
  extra: { pubkey?: string; state?: string } = {},
) => ({
  pubkey: extra.pubkey ?? TOKEN_ACCOUNT,
  account: {
    data: {
      parsed: {
        info: {
          mint,
          state: extra.state ?? 'initialized',
          tokenAmount: { uiAmountString, decimals: 6 },
          ...(delegation && {
            delegate: delegation.delegate,
            delegatedAmount: { uiAmountString: delegation.amount, amount: delegation.raw ?? '1', decimals: 6 },
          }),
        },
      },
    },
  },
})

/**
 * An RPC that answers getTokenAccountsByOwner per token program and getBalance with `lamports`.
 * `statuses` fails calls by their order: 0 = Token, 1 = Token-2022, 2 = SOL balance, then retries.
 */
function rpc(byProgram: Record<string, unknown[]>, statuses: number[] = [], lamports = 0) {
  let call = 0
  const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
    const status = statuses[call++] ?? 200
    if (status !== 200) return new Response('{}', { status })
    const body = JSON.parse(String(init?.body)) as { method: string; params: [string, { programId: string }] }
    if (body.method === 'getBalance') return new Response(JSON.stringify({ result: { value: lamports } }))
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
  it('adds the SOL balance in SOL, not lamports', async () => {
    const data = await body(await handleHoldings(reader(rpc({}, [], 1_250_000_000)), OWNER))
    expect(data.solBalance).toBe(1.25)
  })

  it('still lists the tokens when only the SOL balance failed (solBalance: null)', async () => {
    const data = await body(
      await handleHoldings(reader(rpc({ [TOKEN]: [account(BONK, '1')] }, [200, 200, 503, 503])), OWNER),
    )
    expect(data.solBalance).toBeNull()
    expect(data.items).toEqual([{ mint: BONK, amount: 1 }])
  })

  it('lists approvals per account with what is at stake now, also on empty accounts (future deposits)', async () => {
    const fetchFn = rpc({
      [TOKEN]: [
        account(JUP, '0', { delegate: DRAINER, amount: '1000' }, { pubkey: fakeMint(1) }),
        account(BONK, '5', { delegate: DRAINER, amount: '1000' }, { pubkey: fakeMint(2) }),
        account(PYUSD, '5'),
      ],
    })
    const data = await body(await handleHoldings(reader(fetchFn), OWNER))
    expect(data.approvals).toEqual([
      // Money in the account first: approved 1,000, but only 5 can go right now.
      {
        mint: BONK,
        tokenAccount: fakeMint(2),
        delegate: DRAINER,
        approvedAmount: 1000,
        unlimited: false,
        balance: 5,
        frozen: false,
      },
      {
        mint: JUP,
        tokenAccount: fakeMint(1),
        delegate: DRAINER,
        approvedAmount: 1000,
        unlimited: false,
        balance: 0,
        frozen: false,
      },
    ])
    expect(data.approvalsTruncated).toBe(false)
    expect(data.items.map((i) => i.mint)).toEqual([PYUSD, BONK])
  })

  it('marks "approve unlimited" as unlimited instead of showing a 13-digit number', async () => {
    const unlimited = account(BONK, '2', { delegate: DRAINER, amount: '18446744073709.551615', raw: U64_MAX })
    const [approval] = (await body(await handleHoldings(reader(rpc({ [TOKEN]: [unlimited] })), OWNER))).approvals
    expect(approval).toMatchObject({ unlimited: true, balance: 2 })
  })

  it('finds approvals on Token-2022 accounts too and flags frozen accounts', async () => {
    const frozen = account(PYUSD, '50', { delegate: DRAINER, amount: '10' }, { state: 'frozen' })
    const [approval] = (await body(await handleHoldings(reader(rpc({ [TOKEN_2022]: [frozen] })), OWNER))).approvals
    expect(approval).toMatchObject({ mint: PYUSD, frozen: true, balance: 50 })
  })

  it('keeps the riskiest 100 approvals and says when it cut the list (spam wallets)', async () => {
    const empty = Array.from({ length: 120 }, (_, i) =>
      account(fakeMint(i), '0', { delegate: DRAINER, amount: '1' }, { pubkey: fakeMint(i) }),
    )
    const funded = account(BONK, '9', { delegate: DRAINER, amount: '9' }, { pubkey: fakeMint(200) })
    const data = await body(await handleHoldings(reader(rpc({ [TOKEN]: [...empty, funded] })), OWNER))
    expect(data.approvals).toHaveLength(100)
    expect(data.approvals[0]?.mint).toBe(BONK)
    expect(data.approvalsTruncated).toBe(true)
  })

  it('reads a JSON-RPC error body for the SOL balance as "unknown", not as zero', async () => {
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const { method } = JSON.parse(String(init?.body)) as { method: string }
      const answer = method === 'getBalance' ? { error: { code: -32005, message: 'busy' } } : { result: { value: [] } }
      return new Response(JSON.stringify(answer))
    })
    const data = await body(await handleHoldings(reader(fetchFn as unknown as ReturnType<typeof rpc>), OWNER))
    expect(data.solBalance).toBeNull()
  })

  it('does not keep a wallet with an unknown SOL balance in the cache', async () => {
    const fetchFn = rpc({}, [200, 200, 503, 503])
    const read = reader(fetchFn)
    await handleHoldings(read, OWNER)
    await handleHoldings(read, OWNER)
    expect(fetchFn.mock.calls.length).toBeGreaterThan(4)
  })

  it('ignores approvals that are used up or malformed', async () => {
    const fetchFn = rpc({
      [TOKEN]: [
        account(BONK, '1', { delegate: DRAINER, amount: '0' }),
        account(JUP, '1', { delegate: 'not-an-address', amount: '5' }),
      ],
    })
    expect((await body(await handleHoldings(reader(fetchFn), OWNER))).approvals).toEqual([])
  })

  it('sums accounts per token over Token and Token-2022, drops empty ones and sorts by amount', async () => {
    const fetchFn = rpc({
      [TOKEN]: [account(BONK, '1000.5'), account(BONK, '500'), account(JUP, '0'), account(JUP, '2.25')],
      [TOKEN_2022]: [account(PYUSD, '12000')],
    })
    const data = await body(await handleHoldings(reader(fetchFn), OWNER))
    expect(data).toEqual({
      owner: OWNER,
      solBalance: 0,
      approvals: [],
      approvalsTruncated: false,
      items: [
        { mint: PYUSD, amount: 12_000 },
        { mint: BONK, amount: 1_500.5 },
        { mint: JUP, amount: 2.25 },
      ],
      truncated: false,
    })
    const calls = fetchFn.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
    const programs = calls.filter((c) => c.method === 'getTokenAccountsByOwner').map((c) => c.params[1].programId)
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
    expect(fetchFn).toHaveBeenCalledTimes(4) // Token (429, retried), Token-2022, SOL balance
  })

  it('answers 502 with a friendly message when the RPC keeps failing', async () => {
    const response = await handleHoldings(reader(rpc({}, [503, 503, 503, 503, 503, 503])), OWNER)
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

  it('answers 422 "too many tokens" instead of parsing a giant answer, and does not retry (trading bots)', async () => {
    const fetchFn = rpc({ [TOKEN]: Array.from({ length: 50 }, () => account(BONK, '1')) })
    const response = await handleHoldings(reader(fetchFn, { maxBytes: 1_000 }), OWNER)
    expect(response.status).toBe(422)
    expect(((await response.json()) as { error: string }).error).toMatch(/too many tokens/)
    expect(fetchFn).toHaveBeenCalledTimes(3) // no retry: the wallet will not get smaller
  })

  it('caches a wallet for a short while, so reopening the screen costs no RPC calls', async () => {
    const fetchFn = rpc({ [TOKEN]: [account(BONK, '1')] })
    const read = reader(fetchFn)
    await handleHoldings(read, OWNER)
    await handleHoldings(read, OWNER)
    expect(fetchFn).toHaveBeenCalledTimes(3) // two token programs + SOL balance, once
  })
})
