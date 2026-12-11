# API-Wünsche (Frontend → Backend)

Die Frontend-Session trägt hier ein, welche Daten eine Seite braucht, die es in `API.md` noch nicht gibt.
Die Backend-Session baut sie, ergänzt `API.md` und setzt den Status auf ✅.

Vorlage:

```
## <kurzer Titel>
- Status: offen | in Arbeit | ✅ erledigt (Datum)
- Für welche Seite / welchen Zweck:
- Welche Daten genau (Felder):
- Wie oft wird abgefragt (z. B. beim Öffnen, alle 30 s):
- Notizen:
```

---

## A. Radar: Trending + neue Tokens mit Urteil

- Status: ✅ erledigt (09.12.) — `GET /v1/radar`, siehe API.md
- Für welche Seite / welchen Zweck: Tab „Radar“ + Teaser-Karte auf Home („17 of 20 new tokens smell bad“)
- Welche Daten genau: `GET /v1/radar?list=trending|new` →
  `{ updatedAt, counts: { high, medium, low }, items: [{ address, name, symbol, imageUrl, poolCreatedAt, liquidityUsd, volume24hUsd, priceChange24hPct, risk, score, topReason }] }`
  max. 20 Einträge; `topReason` = `label`/`detail` des wichtigsten roten bzw. gelben Signals (oder null)
- Wie oft: beim Öffnen des Tabs + Ziehen zum Aktualisieren; serverseitig gern 2–5 Min. cachen
- Notizen: Quelle `/onchain/networks/solana/trending_pools` und `/new_pools`. Ein Aufruf soll reichen (Urteile im Worker berechnen).

## B. Nachahmer-Erkennung im Report

- Status: ✅ erledigt (09.12.) — siehe API.md „Nachahmer“
- Für welche Seite / welchen Zweck: Token Report, Banner „This is NOT the real BONK → open the real one“
- Welche Daten genau: neues Feld in `RiskReport`: `impersonates: { address, name, symbol, imageUrl } | null`
  — gesetzt, wenn der Token selbst NICHT bei CoinGecko gelistet ist, aber Name oder Symbol eines gelisteten Solana-Tokens trägt
- Wie oft: mit jedem Report
- Notizen: gleiche Logik wie die Sortierung in `/v1/search`.

## C. Report-Extras: Kauf/Verkauf, Links, Halter-Anzahl

- Status: ✅ erledigt (09.12.) — Felder in `market` + `links`, siehe API.md
- Für welche Seite / welchen Zweck: Token Report, Abschnitte „Price & market“ und „Links“
- Welche Daten genau: in `market`: `buys24h: number | null`, `sells24h: number | null`, `holdersCount: number | null`;
  neues Feld `links: { website: string | null, twitter: string | null, telegram: string | null, discord: string | null }`
- Wie oft: mit jedem Report
- Notizen: Daten liegen schon in `/info` und `/pools` vor (`transactions.h24`, `websites`, `twitter_handle` …).

## D. Chart-Zeiträume

- Status: ✅ erledigt (09.12.) — Parameter `range`, siehe API.md
- Für welche Seite / welchen Zweck: Token Report, Chart mit Umschalter 24h | 7d | 30d
- Welche Daten genau: `GET /v1/token/:mint/chart?pool=…&range=24h|7d|30d` → `ChartPoint[]` wie bisher
  (24h stündlich, 7d 4-stündlich, 30d täglich)
- Wie oft: beim Umschalten
- Notizen: OHLCV-Endpunkt, nur Schlusskurse nötig.

## E. Top-Halter (nur mit Analyst-Key)

- Status: ✅ erledigt (10.12.) — `GET /v1/token/:mint/holders`, siehe API.md (Analyst-Key aktiv)
- Für welche Seite / welchen Zweck: Token Report, Abschnitt „Who owns it“
- Welche Daten genau: `GET /v1/token/:mint/holders` → `{ top: [{ address, percentage, label | null }] (Top 10), count, history: [{ t, count }] (30 Tage) }`
- Wie oft: beim Öffnen des Abschnitts
- Notizen: Ohne Analyst-Key 404/leer → Frontend zeigt nur Top-10-% und Dev-Anteil aus den Signalen.

## F. Letzte Trades

- Status: ✅ erledigt (09.12.) — `GET /v1/token/:mint/trades`, siehe API.md
- Für welche Seite / welchen Zweck: Token Report, Abschnitt „Recent trades“
- Welche Daten genau: `GET /v1/token/:mint/trades?pool=…` → `[{ t, kind: 'buy'|'sell', amountUsd, wallet }]` (letzte 10)
- Wie oft: beim Öffnen des Abschnitts
- Notizen: `/onchain/networks/solana/pools/{pool}/trades`.

## G. Barks: Push-Warnungen (Wallet + Watchlist)

- Status: ✅ erledigt (09.12.) als **Lite-Variante** — `POST /v1/barks`, siehe API.md. Entscheidung des Nutzers: keine Firebase/Push-Server-Variante (Setup-Risiko 5 Tage vor Abgabe). Kein Speicher auf dem Server, keine Signatur nötig; die App hält den Snapshot lokal und zeigt lokale Benachrichtigungen. Anleitung: FRONTEND-REQUESTS.md Punkt 5.
- Für welche Seite / welchen Zweck: Push-Nachrichten + Inbox „Barks“ + Einstellungen „Notifications“
- Welche Daten genau:
  - `GET /v1/barks/challenge?wallet=…` → `{ message, nonce, expiresAt }` (Sign-in-with-Solana-Text, 5 Min. gültig)
  - `POST /v1/barks/subscribe` `{ pushToken, wallet, signature, nonce, watchMints: string[], prefs: { newTokens, rugAlerts, verdictChanges } }` — Backend prüft die Signatur (ed25519) gegen `wallet`; ohne gültige Signatur kein Abo (verhindert, dass jemand fremde Wallets beobachtet). Idempotent, ersetzt alte Einträge
  - `PUT /v1/barks/watch` `{ pushToken, watchMints, prefs }` — Watchlist/Einstellungen ändern ohne neue Signatur
  - `DELETE /v1/barks/subscribe` `{ pushToken }` — „Delete my data“
  - `GET /v1/barks?pushToken=…` → `[{ id, kind: 'new_token'|'rug_alert'|'verdict_change', mint, title, body, createdAt }]`
  - Push-Payload enthält `url: barkley://token/<mint>`
- Auslöser:
  - `new_token`: neuer Token in der Wallet, Urteil medium/high
  - `rug_alert`: Liquidität im Haupt-Pool −50 % in ≤ 1 h (Watchlist + Bestände)
  - `verdict_change`: Risiko-Stufe hat sich geändert
- Wie oft: Cron alle 5 Min. (Cloudflare Cron Trigger), Versand über Expo Push API
- Notizen: Speichert nur Push-Token, Wallet-Adresse, Mints, Einstellungen. Push-Token im Frontend über `expo-notifications`.

## H. Kurze Erklärung fürs Urteil

- Status: ✅ erledigt (10.12.) — Feld `headline` im Report, siehe API.md. Test prüft ≤ 70 Zeichen für alle 11×11 Signal-Paare (rot/gelb).
- Für welche Seite / welchen Zweck: Token Report, Urteils-Fläche. Das Urteil muss ohne Scrollen sichtbar sein; dort ist Platz für höchstens 2 Zeilen (~70 Zeichen).
- Welche Daten genau: neues Feld in `RiskReport`: `headline: string` — ein Satz, höchstens 70 Zeichen, nennt die 1–2 wichtigsten Gründe mit Zahl, z. B. „The creator can still print more, and 10 wallets own 78%.“ bzw. bei low „No red flags in CoinGecko data.“. `summary` bleibt wie bisher (wird weiter unten gezeigt).
- Wie oft: mit jedem Report
- Notizen: Bitte Test, der die Länge ≤ 70 für alle Fälle prüft. Nie das Wort „safe“.

## I. Punktzahl passt zum Urteil

- Status: ✅ erledigt (10.12.) — `score` liegt immer im Band des Urteils: high ≤ 44, medium ≤ 74, low ≥ 75 (siehe API.md). Live: RUMORS „high, 44“.
- Für welche Seite / welchen Zweck: Bericht-Bühne, Watching-Zeilen. Befund 10.12. (live, Token RUMORS): „High risk“ neben „78 of 100“.
  Ein kritisches rotes Signal (z. B. Kurssturz) erzwingt `high`, die Punktzahl bleibt aber hoch. Anfänger lesen „78 ist gut“.
- Welche Daten genau: `score` in dasselbe Band wie `risk` legen, wenn das Urteil erzwungen ist (z. B. `high` → höchstens 44),
  oder ein zusätzliches Feld `scoreConsistent: boolean`. Bevorzugt: Band erzwingen, dann bleibt die Anzeige einfach.
- Wie oft: mit jedem Report, Radar- und Batch-Eintrag.
- Notizen: Bis dahin zeigt das Frontend bei `high` mit `score ≥ 45` statt der Zahl „N red flags“ (`util/format.ts → scoreEvidence`).

## J. Befund: „Low risk“ trotz vier Warnungen bei sehr jungem Token

- Status: ✅ erledigt (10.12.) — zwei Regeln für „low“: (1) nicht bei CoinGecko gelistet UND jünger als 7 Tage → höchstens `medium`, mit eigenem `summary` („A young token that CoinGecko has not listed yet …“); (2) ≥ 3 Warnungen → höchstens `medium` (Mint-/Freeze-Warnungen verifizierter Stablecoins zählen nicht). Alle 45 etablierten Tokens der Kalibrierung bleiben low/medium.
- Befund 10.12. live: RUMORS `CV8u678L71xAv21rGRjnaxvXkHsXvsb99w8z1NCNpump` → `low`, Score 81, bei: 38 Stunden alt, nicht auf CoinGecko,
  nur $14.244 Liquidität, Kurs −41,9 % in 24 h (alle vier `warn`). Wenige Stunden zuvor war derselbe Token `high` (−85,9 %).
- Frage: Sollen mehrere Warnungen zusammen (z. B. ≥ 3 `warn`, oder Alter < 72 h + nicht gelistet) höchstens `medium` ergeben?
  Ein „Low risk“ mit Barkleys „Woof. Nothing smells off.“ auf so einem Token widerspricht dem Versprechen der App.

## K. Wallet-Bestände über den Proxy (statt öffentlicher Solana-RPC im Handy)

- Status: ✅ erledigt (10.12.) — `GET /v1/holdings?owner=`, Typ `WalletHoldings` in `@shared/types`, siehe API.md. Live geprüft: gleiche Bestände wie die offizielle Solana-RPC, ~0,1 s.
- Heute holt die App die Token-Bestände einer Wallet selbst mit `getTokenAccountsByOwner` (Token + Token-2022, jsonParsed)
  bei `https://api.mainnet-beta.solana.com`. Die öffentliche RPC drosselt stark und lehnt Anfragen mit Browser-`Origin` ab (403,
  geprüft 10.12.). Auf dem Handy geht es heute, aber bei der Vorführung ist eine 429 ein Absturz der Wallet-Seite.
- Wunsch: `GET /v1/holdings?owner=<address>` über die private RPC des Proxys. Antwort: `{ owner, items: [{ mint, amount }] }`,
  `amount` schon durch `decimals` geteilt, leere Konten weggelassen, nach Menge absteigend, höchstens 100 Einträge, `truncated: boolean`.
  Fehler wie die anderen Endpunkte (400 bei ungültiger Adresse). Cache 30–60 s reicht.
- Frontend stellt dann `use-wallet-holdings.ts` auf den Proxy um; die Form `Holding { mint, amount }` bleibt gleich.

## K2. Wallet-Bestände: SOL-Preis, Token-Konten und leere Konten

- Status: ✅ erledigt (10.12.) — alle Felder live, siehe API.md `GET /v1/holdings`. Zusätzlich: `accounts` (Anzahl
  Konten pro Token), `closable` + `rentSol` pro leerem Konto und `emptyAccountsRentSol` (SOL, das „Clean up“
  zurückgibt). `rawAmount` ist der Betrag des beschriebenen (größten) Kontos, nicht die Summe.
- Ursprünglicher Wunsch: baut auf K auf. `solBalance` und `approvals` liefert der Proxy schon;
  die App liest beides bereits (`holdings-parse.ts`). Es fehlen der SOL-Preis, die Konto-Details und die leeren Konten.
- Für welche Seite / welchen Zweck: neue Wallet-Seite. Drei Dinge gehen ohne diese Felder nicht:
  1. **Gesamtwert** oben auf der Seite soll das SOL-Guthaben mitzählen. Ohne Preis lässt die App SOL weg
     (sie schätzt nichts), dann ist der große Betrag kleiner als in jeder Wallet-App.
  2. **Revoke** und **Clean up** brauchen die Konto-Adresse und das Token-Programm jedes Bestands. Heute holt die
     App diese Daten direkt vom öffentlichen Solana-RPC (`getTokenAccountsByOwner`), genau das, was Wunsch K
     loswerden wollte. Auf dem Handy geht es, im Web-Preview nicht (403).
  3. **„Clean up“** soll sagen, wie viele leere Token-Konten es gibt und wie viel SOL deren Schließung zurückgibt.
     Leere Konten lässt `items` weg (zu Recht), darum eine eigene Liste.
- Welche Daten genau, als Erweiterung von `WalletHoldings`:
  - `sol: { amount: number, priceUsd: number | null }` — `amount` in SOL (wie `solBalance` heute), `priceUsd` aus
    CoinGecko (`solana`). `solBalance` bitte parallel behalten, bis die App draußen ist.
  - pro Eintrag in `items` zusätzlich: `account: string` (die Token-Konto-Adresse), `programId: string`
    (SPL Token oder Token-2022), `rawAmount: string` (Basis-Einheiten als Text, weil u64 größer sein kann als
    eine JavaScript-Zahl), `decimals: number`, `delegate: string | null`, `delegatedAmount: number`
    (schon durch `decimals` geteilt; bei „unlimited“ zusätzlich `unlimited: true`).
  - `emptyAccounts: [{ account: string, programId: string }]` — Token-Konten mit Guthaben 0, höchstens 100,
    dazu `emptyAccountsTruncated: boolean`.
  - Bei mehreren Konten für denselben Mint: `items` bleibt wie heute ein Eintrag pro Mint mit der Summe, und die
    Konto-Felder beschreiben dann das Konto mit dem größten Guthaben. Alle Konten einer Wallet stehen ohnehin
    über `approvals` + `emptyAccounts` zur Verfügung.
- Wie oft: mit jedem `GET /v1/holdings`. Cache wie bisher 20–60 s; der SOL-Preis darf länger gecacht werden (5 Min.).
- Notizen: Die App liest jedes Feld einzeln und verhält sich ohne sie weiter sinnvoll (`sol.priceUsd` fehlt → SOL
  zählt nicht mit; `emptyAccounts` fehlt → die Gruppe „Empty accounts“ fehlt im Clean-up-Blatt; `programId` fehlt →
  die App fragt vor dem Signieren selbst beim RPC nach). Es bricht also nichts, solange K2 offen ist.

## L. Wortlaut des GT-Score-Befunds ("20 of 100" statt "23/100")

- Status: ✅ erledigt (10.12.) — Befund: „CoinGecko scores it only 23 of 100. Most quality checks fail.“ (gut: „… N of
  100. Pools, trading, holders and project info look solid.“). Auch die `headline` sagt jetzt „CoinGecko rates it only
  23 of 100“ statt „Trust score is only 23/100“ (sonst wirkt es wie Barkleys eigene Note). `value` bleibt „23/100“.
  Neuer Test: kein Begründungstext enthält Abkürzungen wie „e.g. “, die das Trennen am ersten Punkt stören würden.
- Für welche Seite / welchen Zweck: Token-Seite, Block „Why“. Die Zeilen zeigen jetzt den **Befund** aus
  `signal.detail` fett (erster Satz) und darunter grau, was er bedeutet (Rest). Der Name der Prüfung
  (`signal.label`) wird nicht mehr angezeigt — der Wert sagt alles, der Name nichts.
- Was gewünscht ist: `gt_score` schreibt heute „CoinGecko's GT Score is only 23/100. Most quality checks fail.“
  Besser wäre „CoinGecko scores it only 23 of 100. Most quality checks fail.“ (ebenso für `good`/`warn`):
  1. „GT Score“ ist Fachjargon, den ein Einsteiger nicht kennt.
  2. „23/100“ liest sich wie ein Datum oder ein Bruch; „23 of 100“ ist eindeutig.
  3. Die Zuordnung zu CoinGecko muss im Satz bleiben, sonst hält man die Zahl für Barkleys eigene Note.
     Barkley zeigt auf der Seite bewusst keinen eigenen Score mehr.
- Wie oft: mit jedem Report.
- Notizen: Reine Textänderung in `proxy/src/risk/signals.ts` (`gtScoreSignal`), keine Feldänderung. Die App zeigt
  den Satz unverändert an und trennt ihn nur am ersten Punkt (`findingText` in `src/features/barkley/util/report-view.ts`).
  Erster Satz = Befund, Rest = Bedeutung — neue Sätze bitte in dieser Form halten.

## M. Richtung einer Warnung als eigenes Feld (`direction`)

- Status: offen
- Für welche Seite / welchen Zweck: Tab „Alerts“ (Liste). Am Token-Logo sitzt ein kleines Zeichen, das sagt, was
  passiert ist: roter Pfeil nach unten (Rug-Alarm, Urteil schlechter), grüner Pfeil nach oben („looks better now“),
  Plus in der Farbe des Urteils (neuer Token in der Wallet). Dazu muss die App wissen, **in welche Richtung** sich
  ein `verdict_change` bewegt hat und **auf welcher Stufe** er gelandet ist.
- Welche Daten genau (Felder): zwei neue Felder in `Bark`
  - `direction: 'worse' | 'better' | 'new'`
  - `risk: 'low' | 'medium' | 'high' | null` — die Stufe, die jetzt gilt (bei `rug_alert` gern `high`)
- Wie oft wird abgefragt: mit jeder Antwort von `POST /v1/barks`, keine zusätzliche Anfrage.
- Notizen: Heute liest die App beides aus der `id` (`verdict_change:<mint>:medium>high`, `new_token:<mint>:high`,
  `proxy/src/barks-rules.ts` → `makeBark`). In `API.md` ist die Form der `id` aber nur für `rug_alert` dokumentiert und
  sonst als „aus der Zustandsänderung gebildet“ beschrieben — also kein zugesagtes Format. Darum prüft
  `barkBadge` (`src/features/barkley/util/alerts-view.ts`) die `id` streng und zeigt ein neutrales Zeichen, wenn sie
  nicht genau passt: keine erfundene Richtung. Mit `direction` + `risk` fällt das Lesen der `id` weg, und die `id`
  bleibt reine Deduplizierung. Die App bleibt ohne die Felder funktionsfähig (neutrales Zeichen).
