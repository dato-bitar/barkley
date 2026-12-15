# Barkley 🐶

**A watchdog for your Solana wallet.** Like the beagles at airport customs, Barkley sniffs every token before you buy
it and tells you in plain language what smells bad. Powered by CoinGecko onchain data.

Built for the **Long Tail Hackathon** (Superteam × CoinGecko), track **Seeker Mobile Apps**. Native Android app
(Expo / React Native, from the official Solana Mobile template) plus a small Cloudflare Worker backend.

**[Watch the demo (2:15)](https://youtu.be/pPfDfLd-iCg)** and **[download the APK](https://github.com/dato-bitar/barkley/releases/latest)**.

<p>
  <img src="docs/screenshots/welcome.png" width="200" alt="Welcome: Hi, I'm Barkley" />
  <img src="docs/screenshots/copycat.png" width="200" alt="A fake Bonk: High risk, not the real Bonk" />
  <img src="docs/screenshots/report.png" width="200" alt="The real Bonk: Low risk, with the reasons" />
  <img src="docs/screenshots/radar.png" width="200" alt="Radar: new tokens on Solana, checked as they appear" />
</p>

## What it does

- **Check any token.** Search by name, paste an address or link, or scan a QR code. Barkley answers with a verdict
  (**Low / Medium / High risk**), one short headline and every reason in plain words, with numbers and sources.
  Price chart, latest trades and top holders sit underneath.
- **Spots copycats.** A fake "Bonk" with the real name is marked _Possible copycat_ in search, and its report says
  _"Not the real Bonk"_ with one tap to the original.
- **Radar.** The newest and trending Solana tokens, already sniffed. Most fresh launches smell bad.
- **Guards your wallet.** Connect with Mobile Wallet Adapter and Sign in with Solana. Barkley rates every token you
  hold and keeps scam airdrops apart, so one spam token for a cent cannot make the wallet look dangerous.
- **Fixes what it finds.** Revoke approvals that let someone else spend your tokens. Clean up airdrop junk and empty
  accounts and get their rent back in SOL. Every transaction is simulated first and read back in plain words before
  your wallet signs it.
- **Barks when it matters.** Favorite a token or connect a wallet, and Barkley checks in the background and sends a
  notification when a token turns risky.
- **Seeker.** Shows your `.skr` domain as your name.

## Try it

1. Download the APK from **[Releases](https://github.com/dato-bitar/barkley/releases/latest)** and install it on an Android phone or emulator.
2. Open **Check** and try these (live-verified):

   | Token               | Address                                        | Barkley says                                |
   | ------------------- | ---------------------------------------------- | ------------------------------------------- |
   | BONK (real)         | `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` | Low risk                                    |
   | "Bonk" (copycat)    | `BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY` | High risk, not the real Bonk                |
   | LIBRA (rugged 2025) | `Bo9jh3wsmcC2AjakLWzNmKJ3SgtZmXEcSaW7L2FAvUsU` | High risk, tiny pools, 10 wallets own ~99 % |
   | USDC                | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | Low risk                                    |

3. Connect any wallet and sign in. The Solana Mobile **Fake Wallet** works, no funds needed. No wallet at hand?
   **Wallet → Try a sample wallet** shows the guard on Marinade's public DAO treasury.

## How Coingecko API is used

Every verdict comes from CoinGecko onchain data for Solana, turned into eleven plain-language signals:

| Endpoint                                                                  | Used for                                                                                             |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `/onchain/networks/solana/tokens/{address}/info`                          | GT Score, holder distribution, mint/freeze authority, honeypot flag, creator share, socials, listing |
| `/onchain/networks/solana/tokens/{address}/pools`                         | liquidity, pool age, 24h price change, buys vs. sells, market cap                                    |
| `/onchain/search/pools`                                                   | search; copycats ranked below the original                                                           |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`                 | price charts (24h / 7d / 30d)                                                                        |
| `/onchain/networks/solana/pools/{pool}/trades`                            | latest buys and sells                                                                                |
| `/onchain/networks/solana/new_pools`, `/trending_pools`                   | the Radar                                                                                            |
| `/onchain/networks/solana/tokens/{address}/top_holders`, `/holders_chart` | who owns the supply, holder trend (Analyst plan)                                                     |

We calibrated the rules against ~60 live tokens and learned to read the data critically: pools paired with made-up
tokens report billions of fake liquidity, dead pools keep stale reserves after a rug, copycats reuse famous names.
Details: [`proxy/README.md`](proxy/README.md). Every screen with token data shows **"Powered by CoinGecko API"**.

## How Solana is used

- **Mobile Wallet Adapter.** Connect any Solana wallet and **Sign in with Solana** (a free signature, no transaction).
- **Onchain reads.** The wallet scan lists your SPL and Token-2022 tokens, open approvals and empty accounts. Mint and
  freeze authorities are read straight from the mint account via Solana RPC when CoinGecko has no data.
- **Transactions, built in the app.** Revoke (SPL `Revoke`), burn junk and close accounts (`Burn`, `CloseAccount`),
  for both token programs. Each one is simulated on mainnet before the wallet is asked, so a transaction that would
  fail never costs a fee.
- **Seeker.** Your `.skr` domain stands in for the address.

## Architecture

```
Android app (Expo, TypeScript)  ──HTTPS──▶  Barkley proxy (Cloudflare Worker)  ──▶  CoinGecko API
        │                                     risk engine, caching, rate limits  ──▶  Solana RPC
        └── Mobile Wallet Adapter ──▶ your wallet
```

The CoinGecko API key lives only in the Worker, never in the APK. Contract between app and backend:
[`docs/API.md`](docs/API.md). Live backend: `https://barkley-proxy.dato-persoenlich.workers.dev/v1/health`.

## Run it yourself

**Backend:** see [`proxy/README.md`](proxy/README.md) (`npm install`, put a CoinGecko key in `.dev.vars`,
`npx wrangler dev`; 166 tests with `npm test`).

**App** (Node 22, Android SDK, JDK 17):

```bash
npm install
cp .env.example .env          # EXPO_PUBLIC_BARKLEY_API_URL: the live backend above, or your local one
npx expo prebuild -p android
cd android && ./gradlew assembleDebug     # APK: android/app/build/outputs/apk/debug/
npm run dev                               # Metro for the development build
```

On Windows keep the project on a short path without spaces (e.g. `C:\dev\barkley`); the config plugin
`plugins/with-short-native-build-path.js` keeps React Native's C++ build under the 260-character path limit.

## Built during the hackathon

Everything here was built from 9 December 2026, starting from the official Solana Mobile template
(`npx solana-mobile create`, `expo-kit-wallet`): the risk engine, the backend, and all Barkley screens.

---

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## License

Barkley's own code is open source under **AGPL-3.0-only** ([`LICENSE`](LICENSE)), so anyone can read and verify what a
wallet-connected security app does. Parts derived from the Solana Mobile template stay under Apache-2.0
([`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt)). The name "Barkley", the logo and the mascot artwork are not
covered by these licenses; all rights reserved. Details: [`NOTICE`](NOTICE).
