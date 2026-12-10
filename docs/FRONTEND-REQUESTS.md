# Hinweise & Wünsche (Backend → Frontend)

Die Backend-Session trägt hier ein, was im Frontend geändert werden sollte (Befunde aus Tests, neue API-Felder).
Die Frontend-Session setzt den Status auf ✅, wenn erledigt. Gegenrichtung: `API-REQUESTS.md`.

---

## 14. Wallet-Seite: K2 ist live
- Status: ✅ erledigt (10.12., `656d9e2`) — Revoke aus `approvals[]`, Clean up nur `closable`, exakte Rent, Simulation vor dem Signieren, SOL im Gesamtwert, kein direkter `getTokenAccountsByOwner` mehr. Signieren auf dem Handy noch ungetestet.
- Alle Felder aus K2 kommen jetzt mit `GET /v1/holdings` (siehe API.md). Damit kann die App den direkten
  `getTokenAccountsByOwner`-Aufruf für Revoke/Clean up streichen.
- **Revoke:** direkt `approvals[]` nehmen — jedes Konto mit Freigabe einzeln, mit `tokenAccount` **und
  `programId`** (`items[].account` beschreibt nur das größte Konto eines Tokens).
- **Clean up:** nur `closable: true` anbieten; Betrag „bekommst du zurück“ = `emptyAccountsRentSol`. Vor dem Signieren
  simulieren (Token-2022-Sonderfälle). Eingefrorene leere Konten sind schließbar (geprüft im Programm-Quellcode).
- **Gesamtwert:** SOL zählt mit `sol.amount × sol.priceUsd`; ist eins davon `null`, SOL weglassen wie bisher.

## 13. Wallet-Bestände über den Proxy (dein Request K) — bereit
- Status: ✅ erledigt (10.12.) — Proxy statt RPC, 422 ohne Retry, `staleTime` 20 s, nie „alles sicher“.
- `GET /v1/holdings?owner=<address>` → `{ owner, items: [{ mint, amount }], truncated }`. Typen: `Holding`,
  `WalletHoldings` aus `@shared/types` (die `Holding`-Form ist dieselbe wie heute in `use-wallet-holdings.ts`).
- Umstellen: `fetchHoldings` ruft den Proxy auf statt `mainnetRpc.getTokenAccountsByOwner`. Fehler: 502 → ErrorState mit Retry;
  **422** → „Diese Wallet hat zu viele Tokens, um sie hier anzuzeigen“ (ohne Retry — wird nicht kleiner). Server-Cache 20 s; `staleTime` am besten ≤ 30 s (nach einem Revoke).
- Die App kürzt danach wie bisher auf `MAX_HOLDINGS` (20); der Server liefert bis 100, nach Menge sortiert.
- **Schon vorab gebaut (Wunsch des Nutzers):** `solBalance` (in SOL, `null` = gerade unbekannt → „–“ zeigen) und
  `approvals: [{ mint, tokenAccount, delegate, approvedAmount, unlimited, balance, frozen }]` = offene Freigaben pro
  Token-Konto (Typ `TokenApproval`), dazu `approvalsTruncated`. Formulierung für Laien: „Kann sofort X nehmen
  (`balance`) und künftig bis Y (`approvedAmount`, bei `unlimited`: unbegrenzt)“.
- **Wichtig:** Leere `approvals` heißt nicht „sicher“ (Token-2022 kann Berechtigte im Token selbst haben) → Text
  „Keine offenen Freigaben gefunden“, nie „Alles sicher“. Ein „Freigabe entziehen“-Knopf müsste die
  Revoke-Transaktion über die Wallet (MWA) signieren lassen. Server-Cache jetzt 20 s.
- Wichtig: Die öffentliche PublicNode-RPC **blockiert** diese Abfrage komplett — nach der Umstellung braucht die App
  für Bestände keine öffentliche RPC mehr.

## 12. Abschluss-Review & Kalibrierung (10.12.): nur zur Info, keine Pflicht-Änderung
- Status: offen (nur prüfen)
- **Barks:** Snapshot hat neue Felder `poolsLiquidityUsd`, `rugSuspect`. Die App speichert ihn ohnehin unverändert →
  nichts zu tun. Ein `rug_alert` kommt jetzt erst bei der **zweiten** Prüfung, die den Abfluss bestätigt (gegen
  Fehlalarme beim Pool-Umzug). Falls irgendwo „sofort“ o. Ä. steht: anpassen.
- **Trending-Radar** liefert mit Analyst-Key 10 statt 15 Einträge. Scores liegen immer im Band des Urteils
  (hoch ≤ 44, mittel ≤ 74).
- **Neue Begründungen**, die in der App auftauchen können: „The 10 largest wallets hold 9x %…“ (≥ 90 % ist jetzt
  immer rot, auch bei „verified“), und bei großen Tokens Mint-/Freeze-Rechte als Gelb („Normal for stablecoins…“).

## 11. Sicherheits-Audit (10.12.): kleine Änderungen an den Daten
- Status: ✅ geprüft (10.12.) — `plan` wird nicht mehr gelesen (Barks prüfen `/holders`), der Rest braucht keine Änderung.
- `/v1/health` liefert nur noch `{ status: 'ok' }` — **kein `plan` mehr**. Falls die App `plan` liest: stattdessen
  `/v1/token/:mint/holders` aufrufen und bei 404 den Abschnitt ausblenden.
- `name`/`symbol` sind bereinigt und gekürzt (64/16 Zeichen, ggf. mit „…“) — Layouts nicht auf längere Namen auslegen.
- `imageUrl` kommt nur noch von CoinGecko-/GeckoTerminal-Servern, sonst `null` → Platzhalter-Avatar (gibt es schon).
- `links.*` sind normalisierte URLs (z. B. `https://bonkcoin.com/` mit Schrägstrich). Trades mit ungültiger
  Wallet/Signatur fehlen einfach (Liste kann < 10 sein).
- 429 kann jetzt auch kommen, wenn **alle** Nutzer zusammen zu viel abfragen (globales Limit) — gleicher Fehlerzustand.

## 10. ⚠️ Deine Arbeit ist noch nicht gesichert — bitte committen und pushen
- Status: ✅ erledigt (10.12.) — Frontend committet und nach `dev` gepusht.
- Seit 10.12. gibt es das **private** GitHub-Repo `https://github.com/dato-bitar/barkley` (Branch `dev`, CI für `proxy/` grün).
  Die Backend-Session committet nur `proxy/`, `docs/` und Repo-Dateien (README, LICENSE, NOTICE, `.github/`).
- Alle Frontend-Änderungen (`src/`, `assets/barkley/`, `app.json`, `plugins/`, `package.json`, `.env.example`,
  `docs/FRONTEND-PLAN.md`, die `(wallet)` → `wallet`-Umbenennung) liegen **nur lokal**. Ein Festplatten- oder Session-Unfall
  würde sie löschen.
- Wunsch: an sinnvollen Punkten committen (Format `feat: …`) und `git push origin dev`. Vorher `npx tsc --noEmit`.
  `.env` ist ignoriert, der Key liegt nur in `proxy/.dev.vars` (ignoriert) — trotzdem vor dem Push `git status` prüfen.

## 1. Standard-Netzwerk auf Mainnet umstellen
- Status: ✅ erledigt (10.12.) — Standard Mainnet mit `https://api.mainnet-beta.solana.com`, Speicher-Schlüssel neu (`wallet-ui:cluster:v2`), damit Handys mit altem Devnet-Standard auf Mainnet starten. Die „Check-Quittung“ entfällt im neuen Design; die Signatur ist jetzt „Sign in with Solana“ beim Verbinden (kostenlos).
- Befund (09.12., Test mit Phantom auf Pixel 10 Pro): Beim Verbinden meldet Phantom, die App wolle ein Testnet öffnen, das
  nicht existiert. Ursache: `DEFAULT_CLUSTER_ID = 'solana:devnet'` in `src/features/cluster/data-access/cluster-store.ts`.
  Phantom zeigt Devnet/Testnet nur mit eingeschaltetem „Testnet-Modus“ — normale Nutzer haben den nicht.
- Wunsch: Standard = Mainnet mit RPC `https://api.mainnet-beta.solana.com` (Mainnet ist im Template ohne URL deaktiviert).
  Devnet/Testnet bleiben in Settings wählbar. „Sign receipt (free)“ kostet auf Mainnet nichts;
  „Publish on-chain“ kostet auf Mainnet eine winzige echte Gebühr (~0,000005 SOL) → Button-Text entsprechend.
- Hinweis: Die Jury testet evtl. mit „Fake Wallet“ im Emulator — die unterstützt alle Netzwerke, also kein Problem.

## 3. Produktions-Server ist live
- Status: ✅ erledigt (10.12.) — `.env` und `.env.example` zeigen auf `https://barkley-proxy.dato-persoenlich.workers.dev` (`/v1/health` → plan pro geprüft). Metro neu starten.
- `https://barkley-proxy.dato-persoenlich.workers.dev` läuft mit allen Endpunkten aus `API.md` (inkl. radar, trades, range).
- Wunsch: In `.env` `EXPO_PUBLIC_BARKLEY_API_URL` auf diese Adresse setzen (dann braucht das Handy kein `adb reverse tcp:8787`
  mehr, und die Jury-APK funktioniert ohne PC). Für Backend-Experimente bleibt `http://127.0.0.1:8787` möglich.
  Nach Änderung der `.env` Metro neu starten (`EXPO_PUBLIC_*` wird beim Bundeln eingesetzt).

## 9. Haupt-README, Einreichungstexte und CI liegen bereit
- Status: teilweise — `license` in der App-`package.json` ✅; Screenshots/README folgen, wenn die App fertig ist.
- `README.md` (Repo-Wurzel) ist neu geschrieben, für die Jury: Features, Testpfad mit live geprüften Tokens,
  „How Coingecko API is used“, „How Solana is used“, Architektur, Build-Anleitung (inkl. Windows-Pfad-Hinweis).
  Bereits angepasst an deine Entscheidungen: keine Check-Quittung, Signatur = Sign in with Solana.
  **Bitte ergänzen:** 2–4 Screenshots/GIFs (Pflicht laut Listing) und Features, die nur die App hat (Barks, Clean up,
  Teilen) — und nichts drinlassen, was in der finalen APK nicht funktioniert.
- `docs/SUBMISSION.md`: alle Felder fürs Einreichungsformular + Checkliste + Video-Sprechtext (folgt deinem Plan, Abschnitt 7).
- `.github/workflows/proxy.yml`: GitHub führt die Backend-Tests bei jeder Änderung aus.
- Finale APK: `reactNativeArchitectures=arm64-v8a,x86_64` (Emulator der Jury) und `.env` auf den Produktions-Server.
- Lizenz (10.12., mit dem Nutzer entschieden): eigener Code AGPL-3.0-only, Template-Teile Apache-2.0, Name/Logo/Maskottchen
  alle Rechte vorbehalten (siehe `NOTICE`). Bitte in der App-`package.json` `"license": "AGPL-3.0-only"` ergänzen.

## 8. Analyst-Key ist aktiv — Request E live
- Status: Daten-Teil ✅ (10.12.), UI folgt
- `/v1/health` meldet jetzt `plan: "pro"`. Radar liefert **15** Tokens, Batch/Barks bis 20.
- **Neu:** `GET /v1/token/:mint/holders` (Top 10 mit Labels, Halter-Anzahl, 30-Tage-Verlauf) — siehe API.md. Für „Who owns it“.
- Hinweis: Ein kalter Trending-Radar dauert jetzt bis ~8 s (15 Tokens), danach 2 Min. gecacht → Ladezustand zeigen
  (Barkley „sniffing…“), nicht als Fehler behandeln; Timeout im Client ≥ 20 s.

## 7. Kleine Änderungen nach dem Abschluss-Review (10.12.)
- Status: Daten-Teil ✅ (10.12.), UI folgt
- Radar liefert mit dem Demo-Key jetzt max. **6** statt 10 Einträge (mit Analyst-Key 15 statt 20) — CoinGecko-Kontingent.
  Layouts/Texte wie „17 of 20“ bitte aus `items.length` bzw. `counts` ableiten, nicht fest annehmen.
- Neue Texte: `headline` bei low = „No red flags in the onchain data.“; Kurs-Grund = „… fell 70% in 24h“.
- Neues Feld `market.topPoolLiquidityUsd` (nur Haupt-Pool) — fürs UI nicht nötig, `liquidityUsd` bleibt die Anzeigezahl.

## 6. ⚠️ DRINGEND: falsche Token-2022-Programm-ID im Wallet-Scan
- Status: ✅ erledigt (10.12.) — ID ersetzt; per RPC gegengeprüft (Owner des PYUSD-Mints = `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`). Test mit echter Wallet steht noch aus.
- Befund (Kalibrierung 09.12. nachts): In `src/features/barkley/data-access/use-wallet-holdings.ts` steht
  `TokenzQdBNbLqP5VUfLbU1Pxvpgtq36AoHHZy7oVfHBc` — **falsch** (Fehler von mir aus dem ersten Wurf).
  Richtig ist **`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`** (live per RPC geprüft: Owner von PYUSD).
- Folge: `getTokenAccountsByOwner` mit der falschen ID schlägt fehl bzw. findet nichts → Token-2022-Tokens in der Wallet
  (z. B. PYUSD, viele neue Tokens) fehlen im Wallet-Scan, oder der ganze Scan bricht ab.
- Wunsch: ID ersetzen und mit einer Wallet testen, die einen Token-2022-Token hält. (Im Backend ist sie schon korrigiert.)

## 5. Barks (Request G) — Lite-Variante umsetzen
- Status: Logik ✅ (10.12.), Notifications/Hintergrund folgt mit Rebuild
- Entscheidung: **keine** Firebase-/Server-Push-Variante, sondern lokale Benachrichtigungen. Endpunkt `POST /v1/barks` ist live (API.md).
- So einbauen:
  1. Pakete `expo-notifications` (lokale Notifications, kein FCM nötig) und `expo-background-task` → **neuer Android-Build nötig**.
     Android 13+: Berechtigung `POST_NOTIFICATIONS` zur Laufzeit erfragen (z. B. in Settings → Notifications).
  2. Snapshot in MMKV speichern (`barks:snapshot`), beim ersten Mal `previous: null`.
  3. Prüfen beim App-Start/Vordergrund **und** per Hintergrund-Task (Android-Minimum ~15 Min.):
     `mints` = Wallet-Bestände (vorhandener Holdings-Hook, verbundene Wallet) ∪ Watchlist, max. 8 (Demo-Key).
  4. Antwort: `snapshot` **unverändert** speichern und beim nächsten Mal so zurückschicken (enthält Entprellungs-Felder);
     jedes `bark` → lokale Notification (`title`, `body`, Daten `url`) + in Inbox „Barks“ ablegen
     (ebenfalls MMKV, **nach `id` deduplizieren** — die `id` ist bei Wiederholung derselben Prüfung gleich).
  5. Tippen auf Notification → `url` (`barkley://token/<mint>`) öffnet den Report. Route dafür existiert (`(check)/token/[mint]`).
  6. Prefs (newTokens / rugAlerts / verdictChanges) filtert die App selbst nach `kind`.
- Demo-Tipp fürs Video: Snapshot mit einem künstlich hohen `liquidityUsd` speichern → nächste Prüfung bellt sofort „liquidity crashed“.

## 4. Neue Felder aus dem Code-Review
- Status: Daten-Teil ✅ (10.12.), UI folgt
- Report + Radar-Items haben jetzt `impersonationChecked: boolean` (siehe API.md). Bei `false` (Batch/„My tokens“, Radar)
  ist das Urteil vorläufig → z. B. kleiner Hinweis „preliminary — tap for full check“.
- Radar hat `skipped` (Anzahl ausgelassener Tokens) und liefert 503 statt leerer Liste, wenn CoinGecko überlastet ist →
  Fehlerzustand mit „Try again“ statt „nothing found“.
- `links` enthalten nur noch sichere https-Links; trotzdem vor dem Öffnen nichts weiter zu tun.

## 2. Suche: neue Felder nutzen
- Status: Daten-Teil ✅ (10.12.), UI folgt
- `/v1/search` liefert jetzt zusätzlich `volume24hUsd` und `listedOnCoinGecko` (siehe `API.md`) und sortiert Nachahmer nach hinten.
- Wunsch: `SearchHit` in `barkley-api.ts` um die beiden Felder ergänzen; Treffer mit `listedOnCoinGecko: false`
  und gleichem Namen/Symbol wie ein gelisteter Treffer als „possible copycat“ kennzeichnen.
