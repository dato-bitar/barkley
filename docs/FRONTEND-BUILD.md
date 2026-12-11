# Barkley — Bauplan Frontend (Gestaltung umsetzen)

Stand: 10.12.2026 · Eigentümer: Frontend-Session · Grundlage: `docs/FRONTEND-PLAN.md` (Seiten + Abschnitt 10 Gestaltung),
Ansicht: https://claude.ai/artifact/PuuvVDp8TGC7ydvj3UfXa5 · Wünsche vom Backend: `docs/FRONTEND-REQUESTS.md`.
Diese Datei ist der Arbeitsstand. Nach jedem Schritt Häkchen setzen; eine neue Session liest zuerst diese Datei.

## Entscheidungen beim Übergang Gestaltung → Code
- **Signatur-Flow (Jury-Pflicht):** Barks laufen jetzt lokal (Backend-Wunsch 5), eine Signatur fürs Abo entfällt.
  Neue Stelle mit echtem Zweck: **„Connect wallet“ = Sign in with Solana** (MWA `signIn`, ein Schritt: verbinden + unterschreiben,
  kostenlos, geht mit der Fake Wallet). Begründung für Nutzer: „Prove this wallet is yours so Barkley can guard it.“
  Die alte „Check-Quittung“ (Receipt) fällt weg.
- **Nur hell**, kein Theme-Schalter. Schriften Gabarito + Atkinson Hyperlegible Mono über `@expo-google-fonts` (keine native Änderung).
- **Barkley in der App:** SVGs aus `assets/barkley/make.py` als `SvgXml` (react-native-svg). Bewegung erst als ganze Figur
  (Auftauchen hinter der Kante, leichtes Atmen) mit Reanimated; Teil-Animationen (Blinzeln, Rute) danach als Zusatz.
- **Native Pakete gesammelt in EINEM Rebuild:** expo-haptics, expo-notifications, expo-background-task, expo-sharing,
  react-native-view-shot, Share-Intent. Bis dahin funktioniert alles ohne sie (Feature-Erkennung, keine Abstürze).
- **Tab-Leiste = native Android-Leiste (10.12., mit Nutzer entschieden):** `expo-router/native-tabs` statt der eigenen
  schwebenden Dock-Leiste. Gründe: Seeker ist Android (Material-Navigationsleiste kennt jeder), System erledigt Gesten-Rand,
  Schriftgröße, TalkBack und Ripple, Tab-Wechsel läuft nativ, die eigene Versteck-Logik fällt weg. Farben setzen wir
  (Hintergrund weiß, aktive Pille `surface`, Symbole `ink`/`muted`). Umsetzung im Rebuild (Phase D); Symbole brauchen dort
  Android-taugliche Bilder statt SvgXml. Startseite-Entwurf: Artefakt https://claude.ai/artifact/R7YeJNXXXFjv8SMhTvZkjC

## Phase A — Fundament (kein Rebuild)
- [x] Schriften laden (Gabarito 500/600/700/800, Atkinson Hyperlegible Mono 500), Splash bis geladen — in `app-providers.tsx` (10.12.)
- [x] `src/features/ui/theme.ts`: Farben, Abstände, Ecken, Typo-Stufen aus FRONTEND-PLAN §10 (eine Quelle) — 10.12.
- [x] Symbole: Phosphor-Pfade (bold + fill für aktive Tabs) in `src/features/ui/icons.tsx` — generiert: `scripts/gen-ui-assets.py` → `src/features/ui/generated/` (10.12.)
- [x] Barkley: `make.py` erzeugt zusätzlich `src/features/ui/barkley-poses.ts` (lean + portrait je Pose), Komponente `Barkley` — generiert, Komponenten in `primitives.tsx` (10.12.)
- [x] Logo-Komponente aus `assets/brand/` — `LogoMark` (10.12.)
- [x] Bausteine: Stage (Bühne inkl. Statusleisten-Farbe), Sheet-Blatt, LeanBarkley, SpeechBubble, Row, VerdictPill,
      Metric(s), Segmented, Button (primär schwarz / sekundär grau / Text), GlassButton, SearchField, Dock (eigene Tab-Leiste),
      SectionHead, Skeleton, EmptyState, ErrorState
      — je eine Datei in `src/features/ui/`, Barrel `src/features/ui/index.ts`; dazu Tap, Chip, KeyValueRow, TokenAvatar,
      DataBar/Legend. Nur Theme-Werte, nur hell; `npx tsc --noEmit` + `npx expo lint` grün.
- [x] Tabs: Check · Wallet · Profile (Lupe/Wallet/User, aktiv grau hinterlegt + gefüllt); alte Tabs Wallet/Settings aufgelöst — Routen `(check)`, `wallet`, `profile`; Leiste versteckt sich auf Unterseiten (10.12.)
      — Dock fertig (`src/features/ui/dock.tsx` als `tabBar` von `expo-router/js-tabs`, Routen-Namen in `DOCK_TABS`);
      Routen in `src/app/` noch offen

## Phase B — Daten (kein Rebuild)
- [x] API-Client: headline, links, holders, trades, radar (items, counts, skipped), chart range, barks, impersonationChecked,
      SearchHit volumeUsd/listedOnCoinGecko; Timeout 25 s (Radar kalt bis 8 s)
- [x] Hooks: radar, holders (404 = nicht verfügbar), trades, chart(range), search mit Nachahmer-Markierung
- [x] Lokaler Speicher (MMKV): recent, watchlist (+ letztes Urteil), welcomeSeen, barks inbox, barks snapshot, prefs
      (`data-access/local-store.ts`); Barks-Prüfung `data-access/barks.ts` — ohne Notifications (Phase D)

## Phase C — Bildschirme (kein Rebuild)
- [x] Check (Home) — 10.12., im Browser geprüft. Offen: Radar-Seite, Barks-Inbox-Route: Bühne Blau mit Logo, Titel, Unterzeile, Suchfeld mit Paste/Scan, Suchergebnisse mit copycat-Marke,
      Radar-Abschnitt (aus `counts`/`items.length`, nie fest „20“), Watching, Recently checked
- [ ] Radar-Seite (trending/new, Ladezustand „sniffing“, 503 → Fehler mit Try again)
- [x] Bericht — 10.12., im Browser geprüft (Low, High, keine Daten). Offen: Signal-Erklärung als Sheet: Bühne in Urteilsfarbe (Token, Solana, Adresse, Urteil, Punktzahl, 3 Kennzahlen, Sprechblase, Barkley 112),
      Blatt: headline, Why (Nachahmer zuerst), alle Checks (Sheet), Who owns it (holders), Price and market (Chart 24h/7d/30d),
      Recent trades, Links, Fuß; fester Knopf „Watch this token“; Signal-Erklärung als Sheet
- [ ] Wallet: nicht verbunden (Connect = SIWS, oder Adresse/.skr, Sample wallet); verbunden: Bühne in Farbe des schlimmsten
      Urteils, Kennzahlen, Clean up & protect, Umschalter High/Medium/Low, Zeilen; „preliminary“ bei impersonationChecked=false
- [ ] Profile: Wallet-Karte (.skr, Seeker verified, SOL), Barkley's log, Settings (Notifications, Network, Clipboard), About
- [ ] Welcome (einmalig), How Barkley checks, Privacy  (Alerts-Liste + Alert settings: fertig, siehe unten)
- [ ] Leere/Fehler/Lade-Zustände überall (Barkley im Kreis / sniff)

- [x] Startseite neu (10.12., gemeinsam entworfen, Artefakt https://claude.ai/artifact/R7YeJNXXXFjv8SMhTvZkjC): Blau mit
      Avatar (öffnet Seitenleiste), 3D-Barkley groß mittig mit Ausblendung, Titel „What should I sniff?“; Suchfeld oben im Blatt;
      Wallet-Baustein (Satz, Balken, neue Verschlechterungen als Zeilen, Open wallet; ohne Wallet eine Verbinden-Zeile);
      Spalten Favorites/Recently checked | New on Solana; Fußzeile „Powered by CoinGecko API“ (Link). Recently checked beim Tippen ins Feld.
      Dateien: `check-screen.tsx`, `home-hero.tsx`, `home-wallet.tsx`, `home-columns.tsx`, `util/home-view.ts` (+Test)
- [x] Seitenleiste (`side-drawer.tsx`): du + Adresse kopieren, Favorites, Settings, How Barkley checks, Privacy, Konten, Use another wallet, Sign out
- [x] Tabs jetzt Check · Wallet · Alerts (Punkt, solange der Tab das Neue noch nicht gezeigt hat; Route bleibt `/barks`);
      Profile = „Settings“ aus der Seitenleiste; Route `/favorites`
- [x] Alerts (dritter Tab, früher „Barks“) neu gebaut — 11.12.: kein Titel, Avatar-Zeile mit Zahnrad → `/barks/settings`
      („Alert settings“), Liste nach Tagen (Today, Yesterday, „Dec 8“) mit Badge am Logo, Ziehen prüft (kein „Check now“,
      kein „Mark all read“), Zustände „All quiet.“ / „Nothing to watch yet.“ / „Notifications are off“.
      Dateien: `alerts-screen.tsx`, `alerts-list.tsx`, `alert-settings-screen.tsx`, `util/alerts-view.ts` (+Test),
      `data-access/token-faces.ts`, `data-access/push-permission.ts`
- [x] Barkley in 3D: 6 Posen (`assets/barkley/3d/`, `ui/barkley.tsx`, `ui/barkley-art.ts`), Hero `assets/barkley/hero-ready.png`; Vektor-Barkley entfernt
- [x] „Watching“ heißt überall Favorites (Stern); Code-Namen `watchlist` bleiben
- [ ] Bericht und Wallet Schritt für Schritt mit dem Nutzer durchgehen
- [ ] Überall „Data by CoinGecko API“ → „Powered by CoinGecko API“ mit Link

## Phase D — Native (ein Rebuild, 11.12.)
- [x] Pakete: expo-notifications, expo-background-task (+ expo-task-manager), expo-haptics. `npx expo prebuild -p android --clean`,
      gradle.properties-Zeilen angehängt (jetzt `arm64-v8a,x86_64` für die Jury-APK), `gradlew assembleRelease`
- [x] Alerts lite: Prüfung beim Start/Vordergrund (`barks-watch.ts`, älter als 5 Min.) + Hintergrund-Task alle ~15 Min.
      (`barks-task.ts`), lokale Notification (`notify.ts`, Kanal „Alerts“), Tippen öffnet den Token und zählt als gelesen.
      Die Wallet-Adresse für den Hintergrund kommt aus der gespeicherten MWA-Autorisierung (`barkley:barks:owner`).
- [x] Berechtigung echt (`push-permission.ts`): Karte „Notifications are off“ mit „Turn on“ (Android 13+ Dialog, danach Einstellungen)
- [x] Haptik (`ui/haptics.ts`): Urteil High = Reject, Low = Confirm, Medium still; Chart-Tick; Scan gefunden
- [x] Native Tab-Leiste (`expo-router/native-tabs`), Symbole als PNG aus den App-Symbolen (`scripts/gen-tab-icons.py`),
      auf Unterseiten ausgeblendet; Zähler auf Alerts. Eigene Dock-Leiste gelöscht.
- [x] App-Icon, adaptives Icon, Startbild, Benachrichtigungs-Symbol aus `assets/brand/app-icon.svg` (`scripts/gen-app-icons.py`), Version 1.0.0
- [ ] Bewusst weggelassen (Zeit): Teilen-Bild (view-shot), Share-Intent („Teilen an Barkley“)

## Phase E — Wallet-Aktionen
- [ ] Clean up & protect: Revoke (Delegates), Close empty accounts, Burn & close (pro Token gewählt) über MWA, Mainnet

## Backend-Wünsche (FRONTEND-REQUESTS.md) — Zuordnung
| Nr. | Thema | Wo | Status |
|---|---|---|---|
| 1 | Mainnet als Standard | sofort | ✅ 10.12. |
| 2 | Suche: volume24hUsd, listedOnCoinGecko, copycat | Phase B/C | Daten ✅ 10.12., UI ✅ (Chips „Possible copycat“ und „Listed“) |
| 3 | Produktions-Server in .env | sofort | ✅ 10.12. |
| 4 | impersonationChecked, Radar skipped/503, sichere Links | Phase B/C | Daten ✅ 10.12., UI offen |
| 5 | Barks lite | Phase B/D | Logik ✅ 10.12., Notifications offen |
| 6 | Token-2022-Programm-ID | sofort | ✅ 10.12. (per RPC geprüft) |
| 7 | Radar-Längen aus Daten, neue Texte | Phase B/C | Daten ✅ 10.12., UI offen |
| 8 | Holders-Endpunkt, Radar-Ladezeit, Timeout ≥ 20 s | Phase B/C | Daten ✅ 10.12., UI offen |

## Prüfen ohne Handy (Browser-Vorschau)
`npx expo export --platform web --output-dir C:/bwp1` (kurzer Pfad nötig: Windows-260-Zeichen-Grenze bei Schriftdateien),
dann statisch ausliefern mit SPA-Fallback und in Chrome headless mit `--window-size=500,1000` aufnehmen (Chrome headless
rechnet mit mindestens ~500 pt Breite). `polyfill.web.js` lässt im Browser die native Krypto-Erweiterung weg; `app.json`
web.output = "single". Wallet-Funktionen (MWA) gehen im Browser nicht, alles andere zeigt echte Daten.

## Qualität (10.12.)
- Code-Review + TypeScript-Review über Fundament, Daten, Check und Bericht: keine kritischen Befunde; 1 Sicherheitsbefund
  (Token-Links nur noch `https`, `util/safe-url.ts`) und 15 weitere Punkte eingearbeitet, geprüft (tsc, lint, 29 Tests, Browser-Bilder).
- Tests: `npm test` (Vitest 5.1.2 wie im Proxy; Vitest 3 mit nativem Rollup wird auf diesem PC von einer Windows-Richtlinie blockiert).
- Backend-Befunde eingetragen: API-REQUESTS I (Punktzahl passt nicht zum erzwungenen High risk), J („Low risk“ bei sehr jungem Token mit vier Warnungen).
