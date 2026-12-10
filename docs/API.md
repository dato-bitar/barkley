# Barkley API — Vertrag zwischen Frontend und Backend

**Eigentümer:** Backend-Session (`proxy/`). Das Frontend liest diese Datei nur.
Wünsche nach neuen Daten → `docs/API-REQUESTS.md`.

Die Seiten der App sind frei gestaltbar. Diese API liefert **Fähigkeiten** (Daten), keine Bildschirme.

## Basis

| Umgebung | Adresse |
|---|---|
| Lokal (PC) | `http://127.0.0.1:8787` — starten: `cd C:\dev\barkley\proxy && npx wrangler dev --port 8787` |
| Lokal (Handy per USB) | `adb reverse tcp:8787 tcp:8787`, dann im Handy ebenfalls `http://127.0.0.1:8787` |
| **Produktion** | **`https://barkley-proxy.dato-persoenlich.workers.dev`** (Cloudflare Workers, **Analyst-Key seit 10.12.**, gültig bis 31.12.; live seit 09.12.) |

Die App liest die Adresse aus `EXPO_PUBLIC_BARKLEY_API_URL` (Datei `C:\dev\barkley\.env`).
Fertiger Client: `src/features/barkley/data-access/barkley-api.ts` (+ React-Query-Hooks in `use-barkley-queries.ts`).

### Antwort-Hülle (alle Endpunkte)
```ts
{ success: true,  data: T }
{ success: false, error: string }   // error ist ein fertiger, nutzerfreundlicher englischer Satz
```

| HTTP | Bedeutung |
|---|---|
| 400 | Eingabe ungültig (z. B. keine Solana-Adresse) |
| 404 | Token/Chart nicht in CoinGecko-Daten |
| 429 | Zu viele Anfragen: 60 Einheiten/Min pro Aufrufer (IPv6: pro /64-Netz) und ein globales Limit für alle zusammen. Kosten: Report 3, Batch/Barks/Holders 2 pro Token, Radar 5, Suche/Chart/Trades 1. Ungültige Eingaben belasten das globale Limit nicht. |
| 503 | CoinGecko gerade überlastet — später erneut |
| 502 | Sonstiger Fehler beim Datenabruf |

### Typen
Single Source of Truth: `proxy/src/risk/types.ts`. Die App importiert sie als `@shared/types`
(nur `import type`, es landet kein Backend-Code in der APK). Wichtigste Typen: `RiskReport`, `Signal`, `RiskLevel`, `MarketSnapshot`.

## Endpunkte

### `GET /v1/health`
`{ status: 'ok' }` — verrät bewusst keinen Plan (Sicherheits-Audit). Ob Top-Halter verfügbar sind, zeigt `/v1/token/:mint/holders` (200 oder 404).

### `GET /v1/token/:mint` → `RiskReport`
Kern der App: Risiko-Urteil zu einem Token.
```jsonc
{
  "address": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  "name": "Bonk", "symbol": "Bonk", "imageUrl": "https://…",
  "risk": "low",            // 'low' | 'medium' | 'high'  → Ampel grün/gelb/rot
  "score": 89,              // 0–100, höher = besser
  "headline": "No red flags in the onchain data.",   // ≤ 70 Zeichen, 1–2 wichtigste Gründe mit Zahl (Urteils-Fläche)
  "summary": "No major red flags in the onchain data. …",
  "signals": [              // immer 11 Stück, feste Reihenfolge (s. u.)
    { "id": "liquidity", "label": "Money in the trading pools", "status": "good",
      "value": "$187,093", "detail": "$187,093 in its trading pools. Enough to sell normal amounts.",
      "critical": true, "weight": 3 }
  ],
  "market": { "priceUsd": 0.0000018943, "priceChange24hPct": 0, "liquidityUsd": 187092.78,
              "volume24hUsd": 166553.06, "marketCapUsd": 166690521.97,
              "topPoolAddress": "5zpy…uyA9", "topPoolName": "Bonk / SOL",
              "tradingSince": "2023-01-05T08:16:55Z",
              "buys24h": 3547, "sells24h": 4450,        // Swaps im Haupt-Pool, letzte 24 h
              "topPoolLiquidityUsd": 187092.78,         // nur der Haupt-Pool (liquidityUsd = Summe gehandelter SOL/USDC/USDT-Pools)
              "holdersCount": 1015405 },                // alle market-Felder können null sein
  "links": { "website": "https://www.bonkcoin.com", "twitter": "https://x.com/bonk_inu",
             "telegram": null, "discord": "https://discord.gg/…" },   // fertige URLs oder null
  "impersonates": null,     // oder { address, name, symbol, imageUrl } des ECHTEN Tokens (s. u.)
  "sources": { "geckoterminal": "https://www.geckoterminal.com/solana/tokens/…",
               "coingecko": "https://www.coingecko.com/en/coins/bonk" },  // coingecko kann null sein
  "attribution": "Data by CoinGecko API",
  "generatedAt": "2026-12-09T21:00:55.449Z"
}
```
**Signal-IDs:** `honeypot`, `liquidity`, `mint_authority`, `freeze_authority`, `top_holders`, `developer_holding`,
`pool_age`, `price_crash`, `gt_score`, `coingecko_listed`, `socials`.
**Status:** `good` | `warn` | `bad` | `unknown` (unknown = keine Daten, zählt nicht in den Score).
**Score und Urteil passen immer zusammen:** `high` → `score` ≤ 44, `medium` → ≤ 74, `low` → ≥ 75. „Low“ gibt es nie für
ungelistete Tokens unter 7 Tagen und nie bei 3+ Warnungen (Mint-/Freeze-Warnungen verifizierter oder etablierter Tokens zählen nicht mit).
`label`, `value`, `detail`, `summary` sind fertige englische Texte für Laien — direkt anzeigen.
Das Wort „safe“ kommt bewusst nie vor (wir garantieren nichts).

**Nachahmer (`impersonates`):** gesetzt, wenn der Token selbst nicht bei CoinGecko gelistet und nicht verifiziert ist,
denselben Namen trägt wie ein gelisteter Solana-Token (Leer-/Sonderzeichen und Look-alike-Zeichen ignoriert) und
weniger als 1/10 von dessen Handelsvolumen hat. Dann ist `risk` immer `high`, und `summary` sagt „This is not the real <Name> …“.
UI-Idee: Banner + Button „Open the real one“ → Report von `impersonates.address`.

**`impersonationChecked: boolean`:** `true`, wenn sicher ist, dass es kein Nachahmer ist (gelistet/verifiziert oder Prüfung lief).
`false` im Batch und im Radar (die Prüfung kostet je Token eine Extra-Abfrage) oder wenn die Prüfung fehlschlug.
Unbekannte, ungeprüfte Tokens bekommen **nie** `low` — höchstens `medium` mit Hinweis im `summary`.
UI-Idee: bei `false` „preliminary — open for full check“ anzeigen; der Einzel-Report prüft vollständig.

**Links:** Nur `https`-Adressen; X/Telegram/Discord nur auf deren echte Domains (x.com, twitter.com, t.me, discord.gg/com).
Alles andere (z. B. `javascript:`, Phishing-Domains) wird `null`. Trotzdem: Links stammen vom Token-Ersteller.

### `GET /v1/search?q=<2–64 Zeichen>` → `SearchHit[]` (max. 10)
```jsonc
[{ "address": "…", "name": "Bonk", "symbol": "Bonk", "imageUrl": "…",
   "poolName": "Bonk / SOL", "liquidityUsd": 187092.78,
   "volume24hUsd": 166553.06, "listedOnCoinGecko": true }]
```
Sortierung: CoinGecko-gelistete Tokens zuerst, dann nach echtem Handelsvolumen. So landen Nachahmer
(z. B. gefälschte „Bonk“-Tokens mit erfundener Liquidität) hinter dem Original.
Tipp fürs UI: Treffer mit `listedOnCoinGecko: false` und gleichem Namen wie ein gelisteter Token als „possible copycat“ markieren.

### `GET /v1/token/:mint/chart?pool=<topPoolAddress>&range=24h|48h|7d|30d` → `ChartPoint[]`
Schlusskurse, aufsteigend: `[{ "t": 1765310400, "c": 0.0000019 }]` (`t` = Unix-Sekunden, `c` = USD).
`pool` = `market.topPoolAddress` aus dem Report. `range` optional (Standard `48h`):
`24h` = 24 × stündlich, `48h` = 48 × stündlich, `7d` = 42 × 4-stündlich, `30d` = 30 × täglich. Unbekannter Wert → 400.

### `GET /v1/token/:mint/trades?pool=<topPoolAddress>` → `Trade[]`
Die 10 neuesten Trades im Pool, neueste zuerst (auffällige/anomale Trades sind herausgefiltert):
```jsonc
[{ "t": 1796852303, "kind": "sell", "amountUsd": 19.06,
   "wallet": "6nRj…TC8n", "txHash": "2AV6…YTPbaP…" }]   // kind: 'buy' | 'sell' aus Sicht des Tokens
```
Explorer-Link: `https://solscan.io/tx/<txHash>`.

### `GET /v1/token/:mint/holders` → `HoldersView` (nur mit Analyst-Key)
```jsonc
{ "top": [{ "address": "51yZ…QU5j", "percentage": 10.62, "label": null, "valueUsd": 17795245.94 }],  // Top 10
  "count": 1015419,                                   // aktuelle Halter-Anzahl (letzter Verlaufspunkt), kann null sein
  "history": [{ "t": 1794700800, "count": 1027130 }] } // ~30 Tage, täglich, älteste zuerst; leer wenn nicht verfügbar
```
- `label`: CoinGeckos Name für bekannte Wallets (Börsen, Treasuries), sonst `null` (max. 40 Zeichen).
- `percentage`/`valueUsd` können `null` sein. Ohne Analyst-Key → **404** (die App blendet den Abschnitt dann aus).
- Fällt nur der Verlauf aus, kommen trotzdem die Top-Halter (`history: []`, `count: null`). Kostet 2 Rate-Limit-Einheiten.
- Explorer-Link pro Wallet: `https://solscan.io/account/<address>`.

### `GET /v1/holdings?owner=<Wallet-Adresse>` → `WalletHoldings`
Token-Bestände, SOL-Guthaben und offene Freigaben einer Wallet über die private Solana-RPC des Servers (Token +
Token-2022). Ersetzt den direkten RPC-Aufruf im Handy (Request K).
```jsonc
{ "owner": "…", "sol": { "amount": 1.25, "priceUsd": 187.5 }, "solBalance": 1.25,
  "items": [{ "mint": "EPjF…Dt1v", "amount": 12.5, "accounts": 1, "account": "7UX2…oDUi",
              "programId": "Tokenkeg…5DA", "rawAmount": "12500000", "decimals": 6,
              "delegate": null, "delegatedAmount": 0, "unlimited": false }],
  "approvals": [{ "mint": "EPjF…Dt1v", "tokenAccount": "7UX2…oDUi", "programId": "Tokenkeg…5DA",
                  "delegate": "9WzD…AWWM",
                  "approvedAmount": 1000, "unlimited": false, "balance": 5, "frozen": false }],
  "approvalsTruncated": false,
  "emptyAccounts": [{ "account": "9xQe…", "programId": "Tokenz…uEb", "mint": "…", "rentSol": 0.00207408, "closable": true }],
  "emptyAccountsTruncated": false, "emptyAccountsRentSol": 0.00411336,
  "truncated": false }
```
- `amount` ist schon durch `decimals` geteilt; mehrere Konten desselben Tokens sind addiert; leere Konten fehlen.
- Sortiert nach Menge absteigend, höchstens **100** Einträge; `truncated: true`, wenn die Wallet mehr hat.
- `sol.amount` in SOL (nicht Lamports), `sol.priceUsd` von CoinGecko (5 Min. gecacht); jedes einzeln `null`, wenn
  gerade nicht lesbar (Tokens kommen trotzdem). `solBalance` = `sol.amount`, bleibt für ältere App-Versionen.
- Pro Token in `items`: `amount` = Summe über alle Konten dieses Tokens; `accounts` = Anzahl der Konten. **Die
  Konto-Felder (`account`, `programId`, `rawAmount`, `decimals`, `delegate`, `delegatedAmount`, `unlimited`)
  beschreiben das Konto mit dem größten Guthaben** — `rawAmount` ist also dessen Betrag in Basis-Einheiten (als Text,
  u64 passt nicht in eine JS-Zahl), nicht die Summe. Alle Konten stehen zusätzlich in `approvals` / `emptyAccounts`.
- `emptyAccounts`: Token-Konten mit Guthaben 0 fürs Aufräumen, schließbare und die mit am meisten SOL zuerst, max. 100
  (`emptyAccountsTruncated`). `rentSol` = SOL zurück beim Schließen. `closable: false` = jetzt nicht schließbar
  (fremde Close-Authority, einbehaltene Token-2022-Gebühren oder vertrauliche Token-2022-Guthaben — geprüft gegen den
  Quellcode der Token-Programme; „eingefroren“ blockiert das Schließen NICHT). Die App sollte die Transaktion vor dem
  Signieren trotzdem simulieren. `emptyAccountsRentSol` = Summe aller
  schließbaren, auch über die 100 hinaus.
- `approvals`: offene Freigaben (SPL „approve“) **pro Token-Konto**, Konten mit Guthaben zuerst, max. 100
  (`approvalsTruncated`). **Sofort gefährdet ist `balance`**, später eingehende Tokens bis `approvedAmount`.
  `unlimited: true` = „unbegrenzt“ anzeigen, nicht die Riesenzahl. `frozen`: vom Herausgeber eingefroren, gilt
  wieder nach dem Auftauen. Auch leere Konten stehen drin (künftige Einzahlungen).
- **Leere Liste ≠ sicher:** Token-2022-Tokens können einen dauerhaften Berechtigten im Token selbst haben (nicht am
  Konto sichtbar). Die App darf daher nie „alles sicher“ sagen, nur „keine offenen Freigaben gefunden“.
- Entziehen („revoke“) muss die Wallet des Nutzers selbst signieren — reine App-Sache.
- 20 s Cache pro Wallet (nach einem Revoke schnell aktuell). Kostet 3 Rate-Limit-Einheiten. **400** bei ungültiger Adresse. **422** = Wallet zu groß zum Auflisten
  (> 1 MB Antwort, ~2.000+ Token-Konten — fast immer Trading-Bots) → Hinweis ohne „Erneut versuchen“. **502** = RPC
  gerade nicht erreichbar → Fehler mit „Erneut versuchen“.
- Die Wallet-Adresse wird nicht geloggt und nirgends gespeichert (nur 20 s im Arbeitsspeicher).

### `GET /v1/radar?list=new|trending` → `Radar`
Neue bzw. trendende Solana-Tokens mit fertigem Urteil — **ein** Aufruf reicht.
```jsonc
{ "list": "new", "updatedAt": "2026-12-09T21:40:00.000Z",
  "counts": { "high": 10, "medium": 0, "low": 0 },
  "items": [{ "address": "…", "name": "…", "symbol": "HOLD", "imageUrl": null,
              "poolCreatedAt": "2026-12-09T21:31:02Z", "liquidityUsd": 5210.4, "volume24hUsd": 8120.9,
              "priceChange24hPct": -41.2, "risk": "high", "score": 44,
              "topReason": { "label": "Trading since",
                             "detail": "Started trading 9 minutes ago. Most rug pulls happen in the first hours." } }] }
```
- Max. **6** Einträge (Demo-Key) bzw. **15** (Analyst-Key) — wegen CoinGecko-Kontingent und Cloudflare-Limit. `liquidityUsd` ist dieselbe Zahl wie im Report. `topReason` = wichtigster Grund (kritische rote Flagge > rote > gelbe), `null` wenn alles grün.
- Kostet 5 Einheiten des Rate-Limits (60/Min). Daten intern 2 Min. gecacht → Pull-to-refresh öfter als alle 2 Min. bringt nichts Neues.
- Fehlt für einen Token die Info, wird er weggelassen (die Liste bricht nicht ab); `skipped` zählt diese.
  Fällt mehr als die Hälfte aus (meist CoinGecko-Kontingent), kommt **503** statt einer fast leeren Liste.
- Jedes Item hat `impersonationChecked` (im Radar immer `false` für ungelistete Tokens, s. o.).
- Etablierte Tokens mit einem frischen Pool (z. B. neuer BONK-Pool) werden mit allen Pools bewertet, nicht als „neu“.

### `POST /v1/tokens` → `BatchItem[]`
Body `{ "mints": string[] }` — max. **8** (Demo-Key) bzw. **20** (Analyst-Key). Mehr → in Stücken senden (macht der fertige Hook schon).
```jsonc
[{ "mint": "…", "report": RiskReport | null, "error": string | null }]
```
Ein fehlgeschlagener Token bricht den Rest nicht ab.

### `POST /v1/barks` → Änderungs-Warnungen („Barks“), zustandslos
Der Server speichert **nichts**. Die App hält den letzten `snapshot` lokal (z. B. MMKV) und schickt ihn bei jeder Prüfung mit.
```jsonc
// Request
{ "mints": ["…", "…"],          // Wallet-Bestände ∪ Watchlist, max. 8 (Demo) / 20 (Analyst)
  "holdings": ["…"],            // Teilmenge von mints, die in der Wallet liegen (für „new_token“)
  "previous": { …snapshot der letzten Antwort, unverändert… } | null }  // null = erster Lauf
// Response
{ "checkedAt": "2026-12-09T22:10:00.000Z",
  "snapshot": { "<mint>": { "risk": "low", "liquidityUsd": 186697.27, "poolAddress": "31p1…W777", "symbol": "Bonk",
                            "alertedRisk": "low", "calmChecks": 0, "poolsLiquidityUsd": 400735.08, "rugSuspect": false } },   // → lokal speichern, UNVERÄNDERT zurückschicken
  "barks": [{ "id": "rug_alert:<mint>:<pool>:<liquidityBefore>", "kind": "rug_alert", "mint": "…",
              "title": "Bonk: liquidity crashed",
              "body": "More than half of the trading pool is gone. This can be a rug pull.",
              "createdAt": "…", "url": "barkley://token/<mint>" }],
  "failed": ["<mint>"] }        // konnte nicht geprüft werden; alter Eintrag bleibt im snapshot
```
| `kind` | Auslöser |
|---|---|
| `new_token` | Token in `holdings`, der im `previous` fehlt, Urteil `medium`/`high` |
| `rug_alert` | Der zuletzt gemerkte Haupt-Pool ist auf ≤ 50 % gefallen (nur Pools ab $1.000), das Geld ist nicht bloß in einen anderen Pool umgezogen, **und die nächste Prüfung bestätigt es** (eine Prüfung Verzögerung gegen Fehlalarme) |
| `verdict_change` | Risiko schlechter als die zuletzt gewarnte Stufe — oder nach `high` 3 Prüfungen in Folge besser („looks better now“) |

Gegen Fehlalarme (nach Code-Review):
- Erster Lauf (`previous: null`) bellt nie — er legt nur die Basis. Konnte ein Token nicht geprüft werden, bekommt er einen
  Platzhalter (`risk: null`) und gilt später nicht fälschlich als „neu“.
- Fehlende Pool-Daten oder ein Wechsel des Haupt-Pools lösen **keinen** Rug-Alarm aus.
- Springt ein Urteil zwischen `medium` und `high` hin und her, bellt es nur einmal (Entprellung über `alertedRisk`/`calmChecks`).
- Bei einem Rug gibt es nur den `rug_alert`, kein zusätzliches `verdict_change`.
- `id` ist aus der Zustandsänderung gebildet: dieselbe Prüfung zweimal (z. B. nach Netzwerkfehler) → dieselbe `id` → in der App deduplizieren.
- Tokens, die nicht mehr in `mints` stehen, fallen aus dem `snapshot`.
- Body max. 32 KB; kostet pro Token 2 Einheiten des Rate-Limits (60/Min). Copycat-Prüfung läuft hier nicht (wie Batch).

## Verbindliche Regeln aus dem Hackathon (fürs Frontend relevant)
- **„Data by CoinGecko API“** sichtbar überall, wo CoinGecko-Daten angezeigt werden (Komponente `ui/attribution.tsx`).
- Kein API-Key in der App — alles läuft über diesen Proxy.

## Datenkatalog — was das Backend schnell zusätzlich liefern kann
Für die Seitenplanung. Wunsch → `API-REQUESTS.md`.

| Daten | Quelle (CoinGecko) | Key |
|---|---|---|
| Neue Tokens gerade jetzt (meist rot → gute Demo) | `/onchain/networks/solana/new_pools` | Demo |
| Trending-Tokens + ihr Risiko | `/onchain/networks/solana/trending_pools` | Demo |
| Letzte Trades eines Tokens (wer kauft/verkauft) | `/onchain/networks/solana/pools/{pool}/trades` | Demo |
| Längere Charts (Tage/Wochen, Kerzen) | `…/ohlcv/{day|hour|minute}` | Demo |
| Top-Halter eines Tokens | `/onchain/networks/solana/tokens/{addr}/top_holders` | Analyst |
| Halter-Anzahl im Zeitverlauf | `/onchain/networks/solana/tokens/{addr}/holders_chart` | Analyst |
| Wallet-Bestände mit USD-Wert | `/onchain/wallets/{addr}/balances` | Analyst |
| Gewinn/Verlust einer Wallet | `/onchain/wallets/{addr}/pnl` | Analyst |
| Token-Suche über Namen/Symbol | (vorhanden) | Demo |

## Änderungsprotokoll
| Datum | Änderung |
|---|---|
| 09.12.2026 | v1: health, token, search, chart, tokens (batch) |
| 10.12.2026 | Neu: `headline` (Request H, ≤ 70 Zeichen). Rechte-Lookup aus der Chain cacht nur noch echte Antworten. |
| 10.12.2026 | **Request L:** GT-Score-Befund in Alltagssprache („CoinGecko scores it only 23 of 100.“), auch in der `headline`. `value` unverändert. |
| 10.12.2026 | **Request K2:** Holdings mit `sol { amount, priceUsd }`, Konto-Details pro Token (`account`, `programId`, `rawAmount`, `decimals`, `delegate`, `delegatedAmount`, `unlimited`, `accounts`) und `emptyAccounts` + `emptyAccountsRentSol` fürs Aufräumen. |
| 10.12.2026 | Holdings um `solBalance` und `approvals` (Freigaben pro Token-Konto) erweitert; kostet 3 Einheiten. |
| 10.12.2026 | **Request K:** `GET /v1/holdings?owner=` — Wallet-Bestände über die private RPC (Helius). Live gegen die offizielle Solana-RPC verglichen: identisch. |
| 10.12.2026 | Review der Kalibrierung: Rug-Alarm erst, wenn die nächste Prüfung ihn bestätigt (`rugSuspect`; neue Pools werden manchmal Minuten später gelistet — kein Fehlalarm bei Umzug). Rug-Alarm auch dann, wenn der leergeräumte Pool nicht mehr Haupt-Pool ist (neues Snapshot-Feld `poolsLiquidityUsd`, opak, alte Snapshots gehen weiter); kein Alarm, wenn das Geld nur in einen neuen Pool umzieht. Haupt-Pool: gehandelte Pools zuerst. App: keine Änderung nötig. |
| 10.12.2026 | Finale Kalibrierung: Haupt-Pool = Pool gegen SOL/USDC/USDT mit dem meisten glaubwürdigen Geld (nicht der umsatzstärkste — Fake-Crash bei SEND). ≥ 90 % bei den Top 10 ist immer kritisch (auch bei „verified“ — LIBRA ist verified). „Etabliert“ braucht zusätzlich ≥ $25k Tagesvolumen. |
| 10.12.2026 | Abschluss-Review 2: Trending-Radar bewertet wieder mit allen Pools (stimmt mit Detailseite überein), dafür 10 statt 15 Einträge (Analyst). Etablierte Tokens: aktive Mint-/Freeze-Rechte = gelb statt rot. Barks: kein „schlechter“-Bellen, wenn nur Daten fehlen. Globales Limit nur für gültige Anfragen (150/Min). |
| 10.12.2026 | Requests I + J: Score im Band des Urteils (high ≤ 44, medium ≤ 74); kein „low“ für ungelistete Tokens < 7 Tage oder bei ≥ 3 Warnungen. |
| 10.12.2026 | **Sicherheits-Audit:** `/v1/health` ohne `plan`. Token-Report kostet 3 Rate-Limit-Einheiten, zusätzlich globales Limit für alle. `name`/`symbol`/`label` ohne unsichtbare/Steuerzeichen, gekürzt (64/16/40 Zeichen, mit „…“). `imageUrl` nur von CoinGecko/GeckoTerminal-Hosts, sonst `null`. `links` als normalisierte URL (z. B. Schrägstrich am Ende). Trades mit ungültiger Wallet/Signatur werden weggelassen. |
| 10.12.2026 | **Analyst-Key aktiv** (`plan: "pro"`): Batch/Barks bis 20, Radar 15 Tokens (kalt bis ~8 s, dann 2 Min. gecacht). Neu: `GET /v1/token/:mint/holders` (Request E). |
| 10.12.2026 | Abschluss-Review: neues Feld `market.topPoolLiquidityUsd`; Barks vergleichen nur noch den Haupt-Pool (kein Fehl-Rug, wenn ein zweiter Pool ruhig wird). Liquidität: Pool zählt max. 500× sein 24h-Volumen; Fallback auf den umsatzstärksten gehandelten Pool, wenn SOL/USDC/USDT-Pools tot sind; 0 wenn 24 h nichts gehandelt. Radar max. 6/15. Texte: „in the onchain data“, „in 24h“. |
| 09.12.2026 | Kalibrierung Lauf 2: `market.liquidityUsd` (und Signal `liquidity`) = **Summe aller Pools gegen SOL/USDC/USDT** statt nur des umsatzstärksten Pools (Label jetzt „Money in the trading pools“). Mint-/Freeze-Rechte werden direkt aus der Solana-Chain gelesen, wenn CoinGecko keine Daten hat (Token-2022, z. B. PYUSD). |
| 09.12.2026 | Barks-Review-Fixes: Snapshot-Felder `poolAddress`, `alertedRisk`, `calmChecks` (unverändert zurückschicken), stabile `id`, Entprellung, kein Rug bei Pool-Wechsel/fehlenden Daten. Batch + Barks kosten 2 Einheiten pro Token. |
| 09.12.2026 | Neu: `POST /v1/barks` (Request G, Lite-Variante ohne Push-Server) |
| 09.12.2026 | Review-Fixes: `impersonationChecked` (Report + Radar), Radar `skipped` + 503 bei Massenausfall, Links nur https/echte Domains, Nachahmer-Regel strenger (exakter Name, Volumen < 1/10) |
| 09.12.2026 | Produktion live: `https://barkley-proxy.dato-persoenlich.workers.dev` |
| 09.12.2026 | Neu: `/v1/radar` (A), `/v1/token/:mint/trades` (F), Chart-Parameter `range` (D) |
| 09.12.2026 | Report: `market.buys24h`, `market.sells24h`, `market.holdersCount`, `links`, `impersonates` (Requests B + C) |
| 09.12.2026 | search: neue Felder `volume24hUsd`, `listedOnCoinGecko`; Sortierung gegen Nachahmer. Report: Haupt-Pool = meistes Handelsvolumen (Fake-Pools), Tokens < 24 h / GT-Score < 30 / Crash > 50 % / ≥ 2 rote Flaggen → `high`. |
