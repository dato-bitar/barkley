# Einreichung — Long Tail Hackathon, Track „Seeker Mobile Apps“

**Frist: 15.12.2026, 23:59 UTC** (= 16.12., 00:59 deutsche Zeit) · Einreichen auf Superteam Earn:
https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data

Texte unten sind auf Englisch und zum Kopieren. Alles in **[eckigen Klammern]** vor dem Einreichen prüfen: nur behaupten,
was in der finalen APK wirklich drin ist. Backend-Fakten (Zahlen, Endpunkte) sind live geprüft.

---

## Checkliste vor dem Absenden

- [ ] `cd C:\dev\barkley\proxy && npm run smoke` → **ALL PASSED** (Live-Server)
- [ ] Finale APK gebaut mit **arm64-v8a und x86_64** (Jury nutzt evtl. Emulator) → als **GitHub Release** hochgeladen
- [ ] APK auf frischem Gerät/Emulator installiert: Start, Suche, Report, **Wallet verbinden + signieren** (mit „Fake Wallet“ testen)
- [ ] Wallet-Scan mit einer echten Wallet getestet, die einen Token-2022-Token hält (ID ist seit 10.12. korrigiert)
- [ ] `.env` der finalen APK zeigt auf `https://barkley-proxy.dato-persoenlich.workers.dev` (nicht 127.0.0.1)
- [ ] GitHub-Repo **öffentlich**, README vollständig, **kein Key im Repo** (`git grep -n "CG-"` → nichts)
- [ ] Demo-Video ≤ 3 Min., **öffentlich** abrufbar (YouTube „nicht gelistet“ reicht nicht immer → „öffentlich“)
- [ ] „Data by CoinGecko API“ ist in der App überall sichtbar, wo Daten gezeigt werden
- [ ] X-Handle im Profil, mindestens ein Build-in-Public-Post mit @coingecko_api und @superteam

---

## 1. Project name

```
Barkley
```

## 2. One-sentence pitch

```
Barkley is a watchdog for your Solana wallet: it sniffs any token before you buy and explains rug-pull risks in plain language, powered by CoinGecko onchain data.
```

Kürzer (falls Zeichenlimit):
```
A sniffer dog for Solana tokens: plain-language rug checks before you buy, powered by CoinGecko onchain data.
```

## 3. What role does Coingecko API play in your project?

```
CoinGecko API is Barkley's nose. Every verdict is built from CoinGecko onchain data for Solana, turned into eleven plain-language signals a beginner understands:

- Token info: GT Score, holder distribution, mint/freeze authority, honeypot flag, creator share, socials, CoinGecko listing
- Token pools: liquidity, pool age, 24h price change, buys vs. sells, market cap
- Search: find tokens by name, ranked so that copycats sink below the original
- OHLCV: price charts (24h / 7d / 30d)
- Pool trades: the latest buys and sells
- New and trending pools: the Radar shows brand-new launches with a verdict (most of them smell bad)
- Top holders and holder history (Analyst plan): who owns the supply and whether holders are leaving

We calibrated the rules against live tokens and learned to read the data critically: pools paired with made-up tokens report billions of fake liquidity, dead pools keep stale reserves after a rug, and copycats reuse famous names. Barkley only counts traded pools against SOL/USDC/USDT, caps each pool by its real volume, and flags tokens that copy the name of a CoinGecko-listed token. Every screen with token data says "Powered by CoinGecko API" and links back to the source.
```

## 4. How does your project use Solana?

```
Barkley is a native Android app for Solana Mobile (Expo / React Native, built from the official Solana Mobile template).

- Mobile Wallet Adapter: connect any wallet and Sign in with Solana (a free signature that proves the wallet is yours, no transaction)
- Onchain reads: the wallet scan lists every SPL and Token-2022 token you hold and rates each one; mint and freeze authorities are read straight from the mint account via Solana RPC when CoinGecko has no data
- Transactions: revoke token approvals, burn airdrop junk and close empty accounts to get their rent back in SOL. Works for SPL Token and Token-2022. Each transaction is simulated on mainnet first and explained in plain words before your wallet signs it
- Alerts: Barkley checks your favorites and your connected wallet in the background and sends a notification when a token turns risky
- Seeker: shows your .skr domain as your name
```

## 5. X handles

```
@[dein-handle]
```

## 6. Feedback on Coingecko API (optional)

```
What worked great: one token-info call gives GT Score, holder distribution, mint/freeze authority and creator share together; that alone powers most of a rug check. Search with include=base_token and the new/trending pool lists made the Radar easy.

What we had to work around:
1. Fake liquidity: reserve_in_usd of pools paired with made-up tokens reports billions (e.g. on USDC). A "credible liquidity" field (only pools vs. major quotes, or excluding pools with a price far from consensus) would help every builder.
2. Dead pools keep large stale reserves after a rug (LIBRA: $20M, zero volume). A last-trade timestamp per pool would make this easy to filter.
3. mint_authority / freeze_authority are often null for Token-2022 mints (PYUSD, USDS), so we read them from Solana RPC.
4. is_honeypot is "unknown" for most Solana tokens.
5. Token pools return 20 per page; a pool count or the token's first-trade date would give a reliable token age.
```

## 7. Links

| Feld | Wert |
|---|---|
| GitHub | `https://github.com/dato-bitar/barkley` |
| Demo-Video | `[YouTube-/Loom-Link]` |
| APK | `https://github.com/dato-bitar/barkley/releases/latest` |
| Live-API (optional erwähnen) | `https://barkley-proxy.dato-persoenlich.workers.dev/v1/health` |

---

## Testpfad für die Jury (auch fürs Video)

Alle Adressen sind live geprüft (10.12.2026):

| Schritt | Eingabe | Erwartung |
|---|---|---|
| 1 | Suche „bonk“ | Echter BONK (`DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`) steht oben |
| 2 | Echter BONK öffnen | **Low risk**, „No red flags in the onchain data.“ |
| 3 | Fake-BONK `BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY` | **High risk**, „Not the real Bonk: a copycat token.“, Link zum Original |
| 4 | LIBRA `Bo9jh3wsmcC2AjakLWzNmKJ3SgtZmXEcSaW7L2FAvUsU` (bekannter Rug 2025) | **High risk**, „Only $3.0k in its pools, and 10 wallets own 98.8%.“ (Beträge schwanken leicht) |
| 5 | USDC `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | **Low risk** — Mint-Recht aktiv ist bei Stablecoins normal (gelb erklärt) |
| 6 | Radar → New | Fast alle frischen Tokens **High risk** („Started trading … ago“) |
| 7 | Wallet verbinden → Sign in with Solana | Signatur kommt zurück (funktioniert auch mit Fake Wallet ohne Guthaben) |

## Video-Sprechtext (Entwurf, ~2:30 Min.)

> Ablauf aus `docs/FRONTEND-PLAN.md` Abschnitt 7; nur Szenen sprechen, die in der App gebaut sind.

1. **Hook (0:00–0:15):** „Most new tokens on Solana are built to take your money. Barkley is a sniffer dog that checks them before you buy — like the beagles at airport customs.“
2. **Radar (0:15–0:35):** „Here are the newest launches right now. Barkley already sniffed them: almost all of them smell bad — started trading minutes ago, tiny pools, low trust score.“
3. **Copycat (0:35–1:05):** „This looks like BONK. Same name, same logo. Barkley knows it's not the real one — and takes you to the original in one tap.“
4. **Real report (1:05–1:35):** „The real BONK: low risk. Every reason in plain words, with numbers, straight from CoinGecko onchain data.“
5. **Your wallet (1:35–2:05):** „Connect your wallet and Barkley checks everything you hold — including scam airdrops you never asked for.“ [+ Barks/Clean-up, wenn gebaut]
6. **Sign in (2:05–2:20):** „Connect your wallet and sign in — one free signature, no transaction, no funds needed.“
7. **Close (2:20–2:30):** „Barkley. Sniff before you buy. Data by CoinGecko API.“
