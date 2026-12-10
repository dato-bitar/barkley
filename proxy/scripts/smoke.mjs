// Live smoke test against the deployed proxy. Run before the submission and after every deploy:
//   npm run smoke                      (production)
//   npm run smoke -- http://127.0.0.1:8787   (local)
// Exits with code 1 if any check fails.
const BASE = (process.argv[2] ?? 'https://barkley-proxy.dato-persoenlich.workers.dev').replace(/\/$/, '')
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const FAKE_BONK = 'BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

async function api(path, init) {
  const started = Date.now()
  const response = await fetch(`${BASE}${path}`, { ...init, signal: AbortSignal.timeout(30_000) })
  const body = await response.json().catch(() => null)
  return { status: response.status, body, ms: Date.now() - started }
}

const post = (path, body) =>
  api(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } })

let pool = null
const checks = [
  [
    'holdings: wallet balances via the private RPC (request K)',
    async () => {
      // The BONK mint as "owner": a valid address (people send tokens to it by mistake); only the shape is checked.
      const r = await api(`/v1/holdings?owner=${BONK}`)
      const bad = await api('/v1/holdings?owner=nope')
      const d = r.body?.data
      const okShape =
        r.status === 200 && Array.isArray(d?.items) && Array.isArray(d?.approvals) && 'solBalance' in (d ?? {})
      return [okShape && bad.status === 400, `${d?.items?.length} items, invalid owner → ${bad.status}`, r.ms]
    },
  ],
  [
    'health',
    async () => {
      const r = await api('/v1/health')
      const revealsPlan = 'plan' in (r.body?.data ?? {})
      return [r.status === 200 && r.body?.data?.status === 'ok' && !revealsPlan, 'ok, plan not revealed', r.ms]
    },
  ],
  [
    'report: BONK is not high risk',
    async () => {
      const r = await api(`/v1/token/${BONK}`)
      pool = r.body?.data?.market?.topPoolAddress ?? null
      const d = r.body?.data
      return [
        r.status === 200 && d?.risk !== 'high' && d?.attribution === 'Data by CoinGecko API',
        `${d?.risk} ${d?.score}`,
        r.ms,
      ]
    },
  ],
  [
    'report: USDC (verified) is not high risk',
    async () => {
      const r = await api(`/v1/token/${USDC}`)
      return [r.status === 200 && r.body?.data?.risk !== 'high', `${r.body?.data?.risk} ${r.body?.data?.score}`, r.ms]
    },
  ],
  [
    'report: fake BONK is flagged as copycat',
    async () => {
      const r = await api(`/v1/token/${FAKE_BONK}`)
      const d = r.body?.data
      return [
        r.status === 200 && d?.risk === 'high' && d?.impersonates?.address === BONK,
        `${d?.risk}, copies ${d?.impersonates?.symbol}`,
        r.ms,
      ]
    },
  ],
  [
    'report: invalid address → 400',
    async () => {
      const r = await api('/v1/token/not-an-address')
      return [r.status === 400, `status ${r.status}`, r.ms]
    },
  ],
  [
    'search: real BONK ranks first',
    async () => {
      const r = await api('/v1/search?q=bonk')
      return [r.status === 200 && r.body?.data?.[0]?.address === BONK, `first=${r.body?.data?.[0]?.symbol}`, r.ms]
    },
  ],
  [
    'chart: 24h / 7d / 30d',
    async () => {
      const results = await Promise.all(
        ['24h', '7d', '30d'].map((range) => api(`/v1/token/${BONK}/chart?pool=${pool}&range=${range}`)),
      )
      const ok = results.every((r) => r.status === 200 && r.body?.data?.length > 0)
      return [ok, results.map((r) => r.body?.data?.length ?? r.status).join('/'), Math.max(...results.map((r) => r.ms))]
    },
  ],
  [
    'trades',
    async () => {
      const r = await api(`/v1/token/${BONK}/trades?pool=${pool}`)
      return [r.status === 200 && Array.isArray(r.body?.data), `${r.body?.data?.length} trades`, r.ms]
    },
  ],
  [
    // Production runs on the Analyst plan (until 31.12.2026); on a Demo-key server this endpoint answers 404.
    'holders (Analyst plan)',
    async () => {
      const r = await api(`/v1/token/${BONK}/holders`)
      const d = r.body?.data
      return [
        r.status === 200 && d?.top?.length === 10,
        `top ${d?.top?.length}, count ${d?.count}, history ${d?.history?.length}`,
        r.ms,
      ]
    },
  ],
  [
    'radar: new',
    async () => {
      const r = await api('/v1/radar?list=new')
      return [
        r.status === 200 && r.body?.data?.items?.length > 0,
        JSON.stringify(r.body?.data?.counts ?? r.body?.error),
        r.ms,
      ]
    },
  ],
  [
    'radar: trending',
    async () => {
      const r = await api('/v1/radar?list=trending')
      return [
        r.status === 200 && r.body?.data?.items?.length > 0,
        JSON.stringify(r.body?.data?.counts ?? r.body?.error),
        r.ms,
      ]
    },
  ],
  [
    'batch',
    async () => {
      const r = await post('/v1/tokens', { mints: [BONK, USDC] })
      return [
        r.status === 200 && r.body?.data?.length === 2 && r.body.data.every((i) => i.report),
        `${r.body?.data?.length} reports`,
        r.ms,
      ]
    },
  ],
  [
    'barks: first run is silent',
    async () => {
      const r = await post('/v1/barks', { mints: [BONK], holdings: [BONK], previous: null })
      return [
        r.status === 200 && r.body?.data?.barks?.length === 0 && !!r.body?.data?.snapshot?.[BONK],
        'baseline ok',
        r.ms,
      ]
    },
  ],
]

let failures = 0
console.log(`Barkley smoke test → ${BASE}\n`)
for (const [name, run] of checks) {
  try {
    const [ok, detail, ms] = await run()
    if (!ok) failures += 1
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(42)} ${String(ms).padStart(5)} ms  ${detail ?? ''}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${name.padEnd(42)}          ${error instanceof Error ? error.message : String(error)}`)
  }
}
console.log(`\n${failures === 0 ? 'ALL PASSED' : `${failures} FAILED`} (${checks.length} checks)`)
process.exit(failures === 0 ? 0 : 1)
