// Calibration run: rates many real tokens through the proxy and compares the verdict with an expectation per group.
//   npm run calibrate                         (local proxy at http://127.0.0.1:8787)
//   npm run calibrate -- https://…workers.dev
// Throttled for the free CoinGecko Demo key (~30 calls/min). Writes calibration/results.json + results.md.
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:8787').replace(/\/$/, '')
const PAUSE_SEARCH_MS = 2_500
const PAUSE_REPORT_MS = 6_000

// Expectation per group: which verdicts count as correct.
const GROUPS = {
  established: {
    expect: ['low', 'medium'],
    symbols: [
      'JUP',
      'BONK',
      'WIF',
      'PYTH',
      'RAY',
      'JTO',
      'ORCA',
      'RENDER',
      'HNT',
      'W',
      'POPCAT',
      'MEW',
      'BOME',
      'PENGU',
      'FARTCOIN',
      'GRASS',
      'DRIFT',
      'TNSR',
      'KMNO',
      'MOBILE',
      'SAMO',
      'MNDE',
      'MSOL',
      'JITOSOL',
      'GIGA',
      'MOODENG',
      'PNUT',
      'AI16Z',
      'GOAT',
      'ZEUS',
      'CLOUD',
      'SEND',
      'NOS',
      'SHDW',
      'STEP',
      'ATLAS',
      'POLIS',
      'TRUMP',
      'MELANIA',
      'CHILLGUY',
      'SLERF',
      'MYRO',
      'WEN',
      'PONKE',
      'GME',
    ],
  },
  stable: { expect: ['low'], symbols: ['USDC', 'USDT', 'PYUSD', 'EURC', 'USDS'] },
  // QUANT was removed: rugged in 2024 but trades normally today (no red flag) — the expectation was outdated, not the engine.
  rug: { expect: ['high', 'medium'], symbols: ['LIBRA', 'HAWK'] },
}
const NEW_TOKENS_EXPECT = ['high', 'medium']
// Accepted exceptions after manual review. MOBILE: only ~$5.5k in actively traded SOL/USDC pools (deep pools had zero
// trades in 24 h; most trading is on exchanges) — "high" is honest for someone buying on Solana.
// MELANIA (90 %) and SLERF (95 %): ten wallets own nearly everything — red is the honest verdict (final calibration).
const EXPECT_OVERRIDES = {
  MOBILE: ['low', 'medium', 'high'],
  MELANIA: ['medium', 'high'],
  SLERF: ['medium', 'high'],
}
// Symbols that more than one listed token uses: search found "libra-4" instead of the rugged LIBRA (final calibration).
const PINNED = { LIBRA: 'Bo9jh3wsmcC2AjakLWzNmKJ3SgtZmXEcSaW7L2FAvUsU' }

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function api(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(30_000) })
    const body = await response.json().catch(() => null)
    if (response.status !== 503 && response.status !== 429) return { status: response.status, body }
    await sleep(20_000) // quota hit: wait and retry
  }
  return { status: 503, body: null }
}

async function resolveSymbol(symbol) {
  if (PINNED[symbol]) return { address: PINNED[symbol] }
  const { body } = await api(`/v1/search?q=${encodeURIComponent(symbol)}`)
  const hits = body?.data ?? []
  const exact = hits.find((h) => h.listedOnCoinGecko && h.symbol?.toUpperCase() === symbol.toUpperCase())
  return exact ?? null
}

function summarize(report) {
  const flags = (status) => report.signals.filter((s) => s.status === status).map((s) => `${s.id}=${s.value ?? '?'}`)
  return { risk: report.risk, score: report.score, bad: flags('bad'), warn: flags('warn'), unknown: flags('unknown') }
}

async function main() {
  const targets = []
  console.log(`Calibration against ${BASE}\nResolving symbols…`)
  for (const [group, { expect, symbols }] of Object.entries(GROUPS)) {
    for (const symbol of symbols) {
      const hit = await resolveSymbol(symbol)
      if (hit) targets.push({ group, symbol, address: hit.address, expect: EXPECT_OVERRIDES[symbol] ?? expect })
      else console.log(`  (no listed Solana token found for ${symbol})`)
      await sleep(PAUSE_SEARCH_MS)
    }
  }
  const { body: radar } = await api('/v1/radar?list=new')
  for (const item of radar?.data?.items ?? []) {
    targets.push({ group: 'new', symbol: item.symbol ?? '?', address: item.address, expect: NEW_TOKENS_EXPECT })
  }

  console.log(`Rating ${targets.length} tokens…\n`)
  const results = []
  for (const target of targets) {
    const { status, body } = await api(`/v1/token/${target.address}`)
    const row = body?.success
      ? { ...target, ...summarize(body.data), impersonates: body.data.impersonates?.symbol ?? null }
      : { ...target, risk: `error ${status}`, score: null, bad: [], warn: [], unknown: [] }
    row.ok = target.expect.includes(row.risk)
    results.push(row)
    console.log(
      `${row.ok ? 'ok ' : 'XX '} ${target.group.padEnd(11)} ${target.symbol.padEnd(10)} ${String(row.risk).padEnd(7)} ${String(row.score ?? '').padStart(3)}  bad[${row.bad.join(', ')}]`,
    )
    await sleep(PAUSE_REPORT_MS)
  }

  mkdirSync('calibration', { recursive: true })
  writeFileSync(
    'calibration/results.json',
    JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2),
  )
  const lines = [
    `# Calibration ${new Date().toISOString().slice(0, 16)} — ${results.filter((r) => r.ok).length}/${results.length} as expected`,
    '',
    '| ok | group | symbol | verdict | score | red flags | warnings | unknown |',
    '|---|---|---|---|---|---|---|---|',
    ...results.map(
      (r) =>
        `| ${r.ok ? '✅' : '❌'} | ${r.group} | ${r.symbol} | ${r.risk} | ${r.score ?? ''} | ${r.bad.join(', ')} | ${r.warn.join(', ')} | ${r.unknown.join(', ')} |`,
    ),
  ]
  writeFileSync('calibration/results.md', `${lines.join('\n')}\n`)
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} as expected → calibration/results.md`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
