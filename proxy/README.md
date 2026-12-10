# Barkley proxy

The backend of **Barkley**, an Android app that sniffs Solana tokens before you buy them.
It is a small [Cloudflare Worker](https://developers.cloudflare.com/workers/) that holds the CoinGecko API key
(so the key never ships inside the APK) and turns CoinGecko onchain data into a plain-language risk verdict.

**Live:** `https://barkley-proxy.dato-persoenlich.workers.dev` · **API contract:** [`../docs/API.md`](../docs/API.md)

## How CoinGecko API is used

Every verdict is built from CoinGecko onchain data (network `solana`). Nothing is invented; every value links back to its source.

| CoinGecko endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/{address}/info` | GT Score, holder distribution, mint/freeze authority, honeypot flag, developer share, socials, CoinGecko listing |
| `/onchain/networks/solana/tokens/{address}/pools` | liquidity, pool age, 24h price change, buys/sells, market cap |
| `/onchain/search/pools` | token search, copycat detection |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | price charts (24h / 48h / 7d / 30d) |
| `/onchain/networks/solana/pools/{pool}/trades` | recent buys and sells |
| `/onchain/networks/solana/tokens/{address}/top_holders`, `/holders_chart` | top 10 holders with labels, 30-day holder count (Analyst plan) |
| `/onchain/networks/solana/new_pools`, `/trending_pools` | the Radar: brand-new and trending tokens with verdicts |

**Solana onchain:** when CoinGecko has no mint/freeze authority data (common for Token-2022 mints such as PYUSD),
the proxy reads it straight from the mint account via Solana JSON-RPC (`getAccountInfo`, `jsonParsed`).
The public `api.mainnet-beta.solana.com` endpoint answers Cloudflare Workers with 403, so the default is
PublicNode (free, no key); one retry covers its occasional hiccups. PublicNode rate-limits Cloudflare's shared IPs under
load (429), so set a private RPC as a secret for reliable answers: `npx wrangler secret put SOLANA_RPC_URL` (Helius free plan).
If the lookup fails, the rights stay "unknown" — never green by mistake.

**Wallet holdings** (`GET /v1/holdings`) need the private RPC: PublicNode blocks `getTokenAccountsByOwner`
("Request blocked"), so without `SOLANA_RPC_URL` this endpoint answers 502.

## How the verdict works

Eleven signals, each rated `good` / `warn` / `bad` / `unknown`, with a one-sentence explanation for crypto beginners:

| Signal | Red flag when | Critical |
|---|---|---|
| Can you sell it? | honeypot pattern detected | ✔ |
| Money in the trading pools | < $10k in pools against SOL/USDC/USDT, or no pool | ✔ |
| New tokens can be created | mint authority still active (unverified token) | ✔ |
| Your tokens can be frozen | freeze authority still active (unverified token) | ✔ |
| Trading since | younger than 24 hours | ✔ |
| Price last 24h | fell more than 50 % | ✔ |
| CoinGecko trust score | GT Score below 30 | ✔ |
| Top 10 wallets own | more than 60 % (only a warning for big, old, listed, actively traded tokens); **90 %+ is always critical** | ✔ (90 %+) |
| Creator still holds | more than 20 % | |
| Listed on CoinGecko | (warning only) | |
| Website or socials | (warning only) | |

**High risk** if any critical signal is red, two or more signals are red, or the score is below 45.
**Low risk** only with a score of at least 75, no red flag, and enough data — missing data is never treated as good news.

Lessons from calibrating against live tokens:
- **Fake pools:** scammers pair worthless tokens with USDC at made-up prices, so a pool can report billions of
  "liquidity". Liquidity is therefore the **sum of all pools against SOL, USDC or USDT** — assets with trustworthy
  prices. Taking only the busiest pool failed when trading was thin (STEP: $17 in its busiest pool, $26k overall).
- **Copycats:** an unlisted token with the exact name of a CoinGecko-listed token and a tenth of its volume is
  flagged "This is not the real …" and linked to the original. Search ranks listed tokens first.
- **The main pool** (price, 24h change, chart) is the pool against SOL/USDC/USDT with the most credible money, not the busiest
  one: a $15 pool with the most trades showed SEND "-88.7 %" while its real pool was flat.
- **"Verified" is not "safe":** GeckoTerminal verifies submitted project info — rugged LIBRA is marked verified.
- **Established tokens** (CoinGecko-listed, > 180 days, > $250k liquidity, > $25k daily volume) hold most of their supply in exchange and
  treasury wallets, so holder concentration is only a warning there.

## Run it

```bash
npm install
cp .dev.vars.example .dev.vars     # put your CoinGecko API key in it (free Demo key works)
npx wrangler dev --port 8787       # http://127.0.0.1:8787/v1/health
```

| Command | What it does |
|---|---|
| `npm test` | 166 unit + routing tests (Vitest), ~97.67% line coverage |
| `npm run typecheck` | TypeScript, strict |
| `npm run smoke [url]` | 13 live checks against a running proxy (default: production) |
| `npm run calibrate [url]` | rates ~70 real tokens and compares with expectations → `calibration/results.md` |
| `npm run deploy` | deploy to Cloudflare (`npx wrangler secret put CG_API_KEY` once) |

Set `CG_PLAN = "pro"` in `wrangler.toml` when using a paid/Analyst key (larger batches and radar).

## Design notes

- **No database, no accounts.** The proxy stores nothing about users. "Barks" (change alerts) are stateless: the app
  keeps its last snapshot and sends it along; the proxy returns what changed.
- **Quota protection** for the shared CoinGecko key: in-memory cache, one shared upstream call for concurrent identical
  requests, cached 404s, per-IP rate limit where every token costs as many units as it costs CoinGecko calls.
- **Untrusted metadata:** links written by token creators are only passed on as `https` and, for X / Telegram /
  Discord, only on their real domains.
- **Known limits:**
  - CoinGecko rarely has a honeypot result, so that check is often `unknown`.
  - Copycat detection needs an exact name match.
  - Liquidity counts each pool at most 500× its 24h volume, which defeats one-sided pools with a little wash trading,
    but a determined scammer with real trading volume can still look liquid; the other signals usually catch them.
  - "Trading since" uses the token's top 20 pools, so it can understate the age of very old tokens (SOL).
  - Verdicts are heuristics, not guarantees — the app never says "safe".

Data by [CoinGecko API](https://www.coingecko.com/en/api).
