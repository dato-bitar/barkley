# Barkley — Frontend-Plan (Seiten, Funktionen, Inhalt pro Seite)

Stand: 09.12.2026 · Eigentümer: Frontend-Session · Status: **final (v4)**, ohne Rücksicht auf Zeit, so wie es richtig ist.
Datenwünsche dazu: `docs/API-REQUESTS.md` (Einträge A–G).

Änderungen v3 → v4 (nach kritischer Prüfung):
1. **Radar ist kein Tab mehr**, sondern ein Abschnitt auf Check + eigene Seite. Tabs sind für Orte, zu denen man immer wieder zurückkehrt; Radar ist eine Einsicht, kein Alltagsziel.
2. **Die Signatur hat jetzt einen echten Zweck:** „Turn on barks“ = mit der Wallet unterschreiben, dass sie dir gehört (Sign in with Solana). Die „Check-Quittung“ fällt weg, sie existierte nur für die Jury.
3. **Clean-up verbrennt nichts automatisch.** Vorausgewählt sind nur gefahrlose Aktionen; Verbrennen wählt man pro Token selbst.

## 1. Produkt in einem Satz

**Barkley ist der Wachhund für deine Solana-Wallet.** Er prüft Tokens, *bevor* du kaufst, bewacht, was du hältst,
räumt Müll weg und **bellt, wenn etwas passiert.** Jedes Urteil kommt aus CoinGecko-Onchain-Daten, in Klartext, mit Quelle.

Maskottchen: **Beagle.** Das sind die Spürhunde an Flughafen-Zöllen: „Like the beagles at airport customs,
Barkley sniffs out contraband tokens.“

| Moment | Frage des Nutzers | Wo |
|---|---|---|
| Vor dem Kauf | „Ist dieser Token Betrug?“ | Check → Report |
| Beim Stöbern | „Was startet gerade und was davon ist Müll?“ | Check → Radar |
| Im Besitz | „Was in meiner Wallet ist gefährlich? Wer darf meine Tokens bewegen?“ | Wallet |
| Wenn ich nicht hinschaue | „Sag mir Bescheid, wenn etwas schiefgeht.“ | Barks (Push + Inbox) |

## 2. Leitregeln

1. **Erst das Urteil, dann die Gründe, dann die Beweise.**
2. **Navigation nüchtern, Persönlichkeit in Text, Bild, Haptik.**
3. **Jede Wallet-Aktion hat einen echten Nutzen für den Nutzer.** Nichts existiert nur, um ein Jury-Kriterium abzuhaken.
4. **Pflicht-Flow (Verbinden + Signieren) in < 30 s:** Welcome → Connect wallet → Turn on barks (Signatur, kostenlos, geht mit der Fake Wallet).
5. **Nie „safe“.** Low / Medium / High risk. **Barkley verkauft nichts:** kein Swap. Ein Schiedsrichter, der Tickets verkauft, ist nicht neutral.
6. **Nichts Unumkehrbares ist vorausgewählt.**
7. **Rot/Gelb/Grün gehören nur dem Urteil.** Die Markenfarbe ist etwas anderes.
8. **Farbe ist nie das einzige Signal:** immer Icon + Wort, Screenreader-Labels, skalierbare Schrift.
9. **Jeder Bildschirm hat 4 Zustände:** Laden, Inhalt, Leer, Fehler.
10. **„Data by CoinGecko API“** auf jedem Bildschirm mit CoinGecko-Daten.
11. **Ein Eingabefeld versteht alles:** Token-Adresse, Wallet-Adresse, `.skr`-Name, Link, Name/Symbol.

## 3. Navigation

**3 Tabs:** `Check` · `Wallet` · `Profile` + **Glocke (Barks)** oben rechts auf Check und Wallet.

```
Welcome (Modal, einmalig): Hallo → Connect wallet → Turn on barks (Signatur)

Check ──┬─ Check (Home)
        ├─ Scan QR (Modal)
        ├─ Radar
        ├─ Barks (Inbox)
        └─ Token Report ◄──────────────┐  gemeinsam,
Wallet ─┬─ Wallet (Wächter)            │  aus jedem Tab
        ├─ Wallet View (fremde Wallet / .skr)
        ├─ Clean up & protect (Modal-Flow)
        └─ Token Report ───────────────┘
Profile ┬─ Profile
        ├─ Notifications
        ├─ How Barkley checks
        ├─ Privacy
        └─ Network (Vorlage)

Sheets auf dem Report: Signal-Erklärung · Share
Versteckt: Tools (Vorlage)
```

**12 Seiten, 2 Sheets.**

**Global:**
- **Teilen an Barkley** (Android Share-Intent): Token-Link aus X/Telegram/Browser teilen → Report.
- **Deep Links** `barkley://token/<mint>`, `barkley://wallet/<address>`; Push-Warnungen öffnen direkt den passenden Report.
- **Zwischenablage-Hinweis** beim Öffnen: „Check the token you copied?“ (abschaltbar).
- **Haptik:** High = kräftig, Medium = doppelt kurz, Low = ein Tipp.
- **Lokal (MMKV):** Verlauf, Watchlist mit letztem Urteil, Statistik, Einstellungen.

## 4. Seiten im Detail

### 4.0 Welcome (Modal, einmalig)
1. Barkley (*Hallo*): „Hi, I'm Barkley.“ / „I sniff Solana tokens before you buy them and guard the ones you hold.“
   Drei Zeilen: *Check before you buy* · *Guard your wallet* · *Get a bark when something's wrong*.
   **Start sniffing** · **Connect wallet**. Fußzeile: „Barkley reads public CoinGecko data. Not financial advice.“
2. Nach „Connect wallet“: „Want me to bark when something suspicious lands in your wallet?“
   „Sign once to prove this wallet is yours. It's free and moves nothing.“ → **Turn on barks** (Wallet-Signatur) · *Not now*.
3. Erfolg: Barkley wedelt: „I'm on guard.“

### 4.1 Check (Home)
```
┌──────────────────────────────┐
│ (Barkley) Good evening    🔔2│  Glocke → Barks
│ What should I sniff?         │
│ [🔍 Token, wallet, .skr, link]│
│ [⌗ Scan QR]   [📋 Paste]     │
│ ┌ You copied a token. Check? ┐
│ Watching                     │  horizontale Karten, „changed“-Badge
│ [BONK ●Low] [XYZ ●High ⚠chg] │
│ ┌ (Barkley Alarm)           ┐│  Radar-Karte → Radar
│ │ 17 of the 20 newest tokens ││
│ │ are High risk right now →  ││
│ Recently checked             │
│ Data by CoinGecko API        │
└──────────────────────────────┘
```
- **Tippen:** Treffer mit Badges **Listed on CoinGecko** / **Possible copycat**.
- **Adresse erkannt:** Token → Report; Wallet → Wallet View; `.skr` → auflösen → Wallet View.
- **Erster Start:** „Try one: BONK · JUP · a known rug“.
- **Nichts gefunden:** Barkley *verwirrt*: „I couldn't pick up that scent. Try the full address.“
- Watchlist wird beim Öffnen per Batch neu geprüft.

### 4.2 Scan QR (Modal)
Vollbild-Kamera, „Point at a token or wallet address or link“. Erkennt Token, Wallet, Solana-Pay-Links.
Kamera verweigert → Erklärung + „Open settings“.

### 4.3 Radar
```
┌──────────────────────────────┐
│ ← Radar        [Trending|New]│
│ ┌ (Barkley Alarm)           ┐│
│ │ 17 of the 20 newest tokens ││
│ │ are High risk  ●17 ●2 ●1   ││
│ │ updated 1 min ago          ││
│ [img] PEPE2 12 min old ●High │  Alter, Liquidität, wichtigster Grund
│   "Creator can mint more"    │
│ Data by CoinGecko API        │
└──────────────────────────────┘
```
Ziehen zum Aktualisieren, Antippen → Report. Kein „nur grüne“-Filter (wir empfehlen keine Käufe).

### 4.4 Barks (Inbox)
Chronologisch, ungelesene fett:
- 🐾 **New token in your wallet:** „FREEAIRDROP landed in your wallet. High risk — don't interact with it.“ → Report / Clean up
- 🚨 **Rug alert:** „Liquidity of XYZ dropped 84% in 1 hour.“ → Report
- ⚠️ **Verdict changed:** „PEPE2 went from Medium to High risk.“ → Report
- Barks aus: Erklärung + **Turn on barks**. Leer: Barkley *schläft*: „All quiet. I'll bark if something happens.“

### 4.5 Token Report (Herzstück)
```
┌──────────────────────────────┐
│ ←                            │
│ [img] Bonk  BONK  Dez…B263 ⧉ │
│ [3 days old] [Listed on CG] [You hold 1.2M] │
│ ┌ ⚠ This is NOT the real BONK┐  Copycat-Banner
│ │  Open the real one →       │
│ ┌──────────────────────────┐ │
│ │ (Barkley knurrt)         │ │  Pose je Urteil + Haptik
│ │ HIGH RISK      ◔ 23/100  │ │
│ │ "Grrr. This one smells   │ │
│ │  like trouble."          │ │
│ │ summary (Backend)        │ │
│ └──────────────────────────┘ │
│ Why                          │  max. 3 rote/gelbe Signale → Erklär-Sheet
│ [See all 11 checks]          │  Red flags / Warnings / Looks fine / No data
│ Who owns it                  │  Top-10-Balken, Dev-Anteil, Halter-Anzahl + Verlauf
│ Price & market               │  Preis, 24h, Liquidität, Volumen, MCap
│ Buys ███████░░ Sells (24h)   │
│ ~~~ Chart [24h|7d|30d] ~~~   │
│ Recent trades                │  letzte 10 Käufe/Verkäufe
│ Links  Website · X · Telegram│
│ GeckoTerminal · CoinGecko · Open in Jupiter │
│ Checked 21:04 · ↻ Refresh    │
│ Not financial advice. · Data by CoinGecko API │
├──────────────────────────────┤
│ [☆ Watch — bark if it rugs] [⇪] │ feste Leiste
└──────────────────────────────┘
```
- **Watch:** Token in die Watchlist. Barks noch aus → kurzer Hinweis „Turn on barks to get a rug alert“ (führt in den Signatur-Flow).
- **Laden:** Barkley *schnüffelt* + wechselnde Zeilen („Checking the trading pool… / Counting the biggest holders… / Asking CoinGecko…“). Keine künstliche Verzögerung.
- **404:** „CoinGecko has no trading data for this token yet. Brand-new or never traded — be extra careful.“ (Pose *verwirrt*.)
- **Fehler:** Backend-Satz + „Try again“.

**Sheet Signal-Erklärung:** Wert (Farbe + Icon), *What this means*, *Why it matters*, *Where the data comes from*. Texte je `SignalId` im Frontend.

**Sheet Share:** Urteils-Bild (Pose, Token, Ampel, 3 Gründe, „Data by CoinGecko API“, Deep Link) über das System-Teilen.

### 4.6 Wallet (Wächter, eigene Wallet)
**Nicht verbunden:** Barkley *Hallo*: „Connect your wallet and I'll guard every token in it.“ · **Connect wallet** ·
„…or check any wallet or .skr name“ · **Try a sample wallet** (die Fake Wallet der Jury ist leer).

**Verbunden:**
```
┌──────────────────────────────┐
│ Wallet   alice.skr ✓Seeker 🔔│
│ ┌ (Barkley knurrt)          ┐│
│ │ 3 of 14 tokens smell bad   ││
│ │ 2 apps can move your tokens││  Delegates
│ │ $1,240 in checked tokens   ││
│ │ [●3 High][●2 Med][●9 Low]  ││  Filter-Chips
│ ┌ 🧹 Clean up & protect     ┐│
│ │ Revoke 2 · close 12 empty  ││
│ │ · get ~0.03 SOL back  →    ││
│ [img] FREEAIRDROP ●High  >   │  Menge, USD-Wert, Grund
│ Barkley doesn't know these (5)│ ohne CoinGecko-Daten, oft Spam
│ 🐾 Barks are on for this wallet │ bzw. „Turn on barks“
│ Data by CoinGecko API        │
└──────────────────────────────┘
```
- **Leer:** Barkley *schläft* + „Try a sample wallet“. **Laden:** „Sniffing 14 tokens…“ mit Fortschritt.
- Bei Devnet: „Balances always come from Solana mainnet.“

### 4.7 Wallet View (fremde Wallet / `.skr`)
Wie 4.6, aber Banner „Viewing alice.skr · read only“, ohne Clean-up und ohne Barks (kein Stalking-Werkzeug).

### 4.8 Clean up & protect (Modal-Flow, eigene Wallet, Mainnet)
1. **Auswählen**, drei Gruppen:
   - *Revoke access* — Token-Konten mit Delegate („This app can still move your tokens“). **Vorausgewählt.**
   - *Close empty accounts* — gefahrlos, SOL zurück. **Vorausgewählt.**
   - *Burn & close junk* — High risk + unbekannte Tokens. **Nicht vorausgewählt**, pro Token antippen. Satz: „Burning destroys these tokens forever.“
2. **Prüfen:** „Revoke 2 · Close 12 · You get back ~0.0245 SOL.“
3. **Signieren** über MWA (Revoke / Burn / CloseAccount, bei Bedarf mehrere Transaktionen, Fortschritt „2 of 3 signed“).
4. **Erfolg:** Barkley wedelt: „Woof! 2 apps locked out, 12 empty accounts gone, 0.0245 SOL back.“ + Explorer-Links.

### 4.9 Profile
- **Wallet-Karte:** `.skr`-Name, Adresse, **Seeker verified** (Genesis Token), SOL-Saldo, Connect/Disconnect.
- **Barkley's log:** „42 tokens checked · 13 warnings · 2 apps revoked · 0.0245 SOL recovered“.
- **Settings:** Notifications · Network · „Check clipboard on open“. (Kein Theme-Schalter, s. Abschnitt 10.)
- **About:** How Barkley checks · Privacy · Disclaimer · Data by CoinGecko API · GitHub · Version.

### 4.10 Notifications
Status „Barks on for alice.skr“ bzw. **Turn on barks** (Signatur). Schalter: *New tokens in my wallet* · *Rug alerts* ·
*Verdict changes*. Stille Zeiten. **Delete my data** (meldet Wallet + Push-Token beim Backend ab).

### 4.11 How Barkley checks
Die 11 Checks in Klartext, welche kritisch sind, wie der Score entsteht, dass „No data“ nicht zählt, wann Barks auslösen, Quelle CoinGecko Onchain.

### 4.12 Privacy
Gespeichert wird nur Wallet-Adresse + Push-Token + Watchlist, und nur bei eingeschalteten Barks. Keine Keys, keine Namen, kein Tracking.
Die Signatur beweist nur den Besitz und bewegt nichts. Pflicht für den dApp Store.

## 5. Bewusst NICHT gebaut

| Idee | Warum nicht |
|---|---|
| Swap / Kaufen in der App | Barkley ist Schiedsrichter, nicht Verkäufer. Vertrauen ist das Produkt. Ersatz: Link „Open in Jupiter“. |
| Check-Quittung signieren | Kein echter Nutzen für den Nutzer. Die Signatur bekommt mit „Turn on barks“ einen echten Zweck. |
| KI-Chat „Ask Barkley“ | Ein Sprachmodell kann sich etwas ausdenken, und bei Sicherheitsfragen ist das gefährlich. Alle Texte sind fest. |
| Fremde Wallets beobachten | Stalking-Werkzeug. Barks nur für die eigene, per Signatur bewiesene Wallet. |
| Radar als Tab | Einsicht, kein Alltagsziel. Bleibt eine Karte auf Check + eigene Seite. |
| Portfolio-Tracking, Login, Widget | Nicht unser Produkt; Push deckt „ohne App öffnen“ ab. |

## 6. Maskottchen-Posen (Beagle, ein Stil)

| Pose | Wo |
|---|---|
| Hallo / sitzt | Welcome, Home, Wallet (nicht verbunden), App-Icon, Splash |
| Schnüffelt (animiert) | Laden Report / Wallet / Radar |
| Wedelt | Low risk, „I'm on guard“, Clean-up-Erfolg |
| Ohren hoch, skeptisch | Medium risk |
| Knurrt | High risk, Wallet mit roten Tokens |
| Bellt / Alarm | Radar-Karte, Barks, Push-Icon |
| Verwirrt | Nicht gefunden, 404, Fehler |
| Schläft | Leere Zustände, Barks leer |

Per KI-Bildgenerator in festem Stil (flach, dicke Kontur, freundlich), transparente PNGs @2x/@3x, Animation mit Reanimated.

## 7. Demo-Video (3 Min.)

1. Check-Home → **Radar:** „17 of 20 new tokens smell bad.“
2. Token-Link auf X → **Teilen an Barkley** → Copycat-Banner + High risk + Gründe → Grund antippen → Erklärung.
3. **Watch** → „Turn on barks“ → Wallet signiert („prove it's yours“).
4. Ein Spam-Airdrop landet in der Wallet → **Push: Barkley bellt** → Report.
5. **Clean up & protect** → „2 apps locked out, 0.02 SOL back.“
6. Profile: `.skr` + Seeker verified. Schluss: „Data by CoinGecko API.“

## 8. Baureihenfolge (Abhängigkeiten, nicht Zeit)

1. Gerüst: 3 Tabs, Universal-Eingabe, Deep Links, native Pakete (Share-Intent, Bild-Teilen, Haptik, Bottom Sheet, Push) in **einem** Rebuild
2. Token Report + Sheets (Kern, alles hängt daran)
3. Check-Home, Scan, Welcome inkl. Signatur-Flow
4. Wallet + Wallet View + Clean up & protect
5. Radar
6. Barks (Inbox, Push, Notifications) — sobald Backend G steht
7. Profile, How Barkley checks, Privacy
8. Maskottchen, Icon, Splash, Barrierefreiheit-Durchgang, dApp-Store-Reife

## 9. Offene Punkte

- [ ] Öffentliche Beispiel-Wallet mit gemischten Tokens + Spam-Airdrops (keine Privatperson)
- [ ] Ein bekannter Rug-Token als Beispiel auf Home
- [ ] Mainnet-RPC für Clean-up (kein Key in der APK)
- [ ] Analyst-Key bis 12.12. (Top-Halter, Halter-Verlauf)
- [ ] Gestaltung Schritt 2–9 (Abschnitt 10)

## 10. Gestaltung

Vorbild: **Snokk** (`C:\Users\datob\Sidehustle\fitness-app`, `docs/frontend/SEITEN.md` Abschnitt „Gestaltung“,
Werte in `apps/mobile/src/theme/tokens.ts`). Wird Schritt für Schritt entschieden; hier steht nur, was entschieden ist.

**1 Richtung — entschieden 09.12.2026**
- **Hell. Nur hell.** Kein Dark Mode, kein Theme-Schalter. Gründe:
  1. Barkley verkauft Vertrauen an Anfänger. Hell wirkt ruhig und ehrlich, Dunkel wirkt nach Trading-Terminal, also nach der Welt, vor der Barkley warnt.
  2. Abheben: Phantom, Solflare, Jupiter, DexScreener und die meisten Hackathon-Apps sind dunkel. Hell fällt in der Jury-Reihe auf.
  3. Die Ampel trägt auf Hell besser: Rot/Gelb/Grün bleiben Signal, statt auf Schwarz zu leuchten wie ein Casino.
  4. Ein gezeichneter Beagle wirkt auf Hell warm und freundlich, auf Schwarz wie ein Spiel.
  5. Ein Theme richtig statt zwei halb. Jede Farbe, jede Pose, jedes Teilen-Bild wird einmal geprüft, nicht zweimal.
- Dunkel gibt es nur für Hinweise (Toast) und das Copycat-Banner, beide in Schwarz. Startbild und App-Icon tragen die Markenfarbe (Schritt 2).
- Eine Seite beantwortet eine Frage. Ruhige Zeilen statt Kästen. Soll nach echtem Team aussehen, nicht nach KI.

**Aus Snokk übernommen (gilt ab jetzt):**
- Genau **eine** Markenfarbe; alles andere Schwarz und warmes Grau. Bei Barkley zusätzlich die drei Urteilsfarben, die nur das Urteil tragen.
- Zwei Schriften: eine Textschrift, eine schmale/kräftige für Seitentitel, Urteil und große Zahlen (Score). Feste Größenstufen, keine neuen Größen.
- Raster 4; Abstände 4 · 8 · 12 · 16 · 20 (Seitenrand) · 24 · 32. Ecken: rund für Knöpfe/Marken/Avatare, 32 große Flächen, 20 mittlere, 12 kleine; innere Ecke = äußere minus Abstand.
- **Flach:** Flächen eine Stufe dunkler als die Seite, ohne Rahmen, ohne Schatten. Schatten nur für Schwebendes (Leiste, Sheets).
- Linien nur zwischen Zeilen, ab dem Text, nicht über der ersten und unter der letzten.
- Mindestmaße: Tippfläche 48, Zeile 64, Hauptknopf 56 hoch und volle Breite.
- **Ein Hauptknopf je Seite, schwarz.** Auf Seiten ohne Leiste steht er unten fest. Zweiter Knopf: graue Fläche.
- Zerstörendes (Burn, Disconnect, Delete my data): rote Schrift auf grauer Fläche, nie rot gefüllt, Nachfrage im Sheet.
- Leiste unten schwebend, immer Symbol + Wort; aktiver Tab gefülltes Symbol. Symbole: Phosphor „bold“.
- Vier Zustände je Seite: **Laden = graue Platzhalter in der Form der Seite, kein Kreisel** (Ausnahme: der schnüffelnde Barkley auf dem Report) · Leer = sagt, was hier stehen wird, + nächster Schritt · Fehler = was ist passiert, was ist sicher, „Try again“, kein Code · ohne Netz = letzter Stand mit Uhrzeit.
- Lesbare Seiten links ausgerichtet; Seiten mit einer einzigen Aussage (leer, Fehler, Erfolg) mittig.
- Keine Trennpunkte zwischen Angaben („BONK · Dez…“ wird zu eigenen Zeilen/Marken). Eine Zahl steht nie nackt (Einheit oder Wort dazu). Was das Bild zeigt, sagt kein Satz noch einmal.
- Jede große Fläche hat ein Bild (bei Barkley: die Pose).
- Bewegung mit Aufgabe: Drücken 120 ms auf 96 %, kleine Wechsel 220 ms, Loslassen 260 ms federnd, Seiten/Sheets 320 ms; „Bewegung reduzieren“ = nur überblenden. Toasts von oben.
- Haptik: leichter Tick bei Knopf/Schalter/Tab, Urteils-Haptik wie in Abschnitt 3.
- Text folgt der Schriftgröße des Handys bis zum Doppelten.

**Bewusst anders als Snokk:**
- **Maskottchen statt Figur:** Barkley ist das einzige Bild der App (Snokk: Cyborg-Figur, kein Maskottchen). Gleiche Regel: ein Stil, keine Fotos, keine Emojis in der UI.
- **Urteilsfarben** zusätzlich zur Markenfarbe; sie erscheinen nie für etwas anderes als ein Urteil.
- **Sprache:** App-Texte nur Englisch (Jury), Snokk ist zweisprachig.

**2 Markenfarbe — entschieden 09.12.2026: Collar Blue `#6E9BFF`** (Kornblume; erster Entwurf `#4D97F8` verworfen, im Bild zu nah am Standard-App-Blau) (Ansicht: https://claude.ai/artifact/97n2VKE7xcUXjyp3tSidxx)
- Immer als Fläche mit **schwarzer** Schrift, nie als Schrift oder dünne Linie auf Hell, nie auf Hauptknöpfen (schwarz), nie im Urteil, keine Abstufungen.
- Steht auf: Barkleys Halsband (jede Pose), App-Icon und Startbild (Barkley auf Blau), aktiver Tab, große Flächen, auf denen Barkley spricht (Radar-Karte, „I'm on guard“, Teilen-Bild), Zustände „passt auf“ (Barks an, beobachtet).
- Gründe: einzige freie Spur (Ampel + Zwischentöne vergeben, Lila = Phantom/Solana, Pink = Magic Eden/zu nah an Rot); eigen durch Kornblume (Hauch Violett, klar blau, weit weg von Phantoms Lavendel) + schwarze Schrift statt Bank-Dunkelblau; Gegenfarbe zum Beagle-Fell; neben der Ampel die einzige Farbe ohne Wertung.
- Grundtöne (vorläufig, mit Schritt 4 final): Seite `#F4F3EF`, Fläche `#E8E6E0`, Text `#161512`, Nebentext `#77746C`, Linie `#E0DED7`.

**3 Schrift — entschieden 09.12.2026: Gabarito + Atkinson Hyperlegible Mono** (Ansicht aller Schritte: https://claude.ai/artifact/PuuvVDp8TGC7ydvj3UfXa5)
- **Gabarito** (eine Familie): 800 für große Zahl, Urteil, Seitentitel und Barkleys Sätze; 500/600/700 für Text. Pakete `@expo-google-fonts/gabarito`, `@expo-google-fonts/atkinson-hyperlegible-mono`.
- **Atkinson Hyperlegible Mono 500** nur für Adressen und Signaturen (I, l, 1 unverwechselbar; Nachahmer unterscheiden sich in der Adresse).
- Gründe: Barkleys Stimme („Grrr.“) braucht eine Schrift, die Sätze warm und bestimmt trägt; Snokks Extra Condensed schreit in Sätzen. Eine Familie = eine Stimme. Unter den Kandidaten am schmalsten.
- Stufen (Größe/Zeilenhöhe/Schnitt): große Zahl 56/58/800 · Urteil, Hauptname 40/44/800 · Seitentitel 34/38/800 · Barkley spricht 22/27/800 · Knopf 17/22/600 · Zeilentitel 16/21/600 · Text 16/22/500 · Nebentext und Abschnitt 14/19/500 bzw. 600 · Adresse 14/20/Mono · Marke 13/16/600 · Leiste 12/14/600. Ab 34: Laufweite −1 %, ab 56: −2 %. Keine neuen Größen.
- Anders als Snokk: Text eine Stufe größer (Anfänger lesen die Erklärungen), Zahlen deutlich kleiner (das Wort ist das Urteil, die Zahl der Beleg).
- Ausgeschieden: Sofia Sans Extra Condensed, Bricolage, Funnel Display, Schibsted, Rethink Sans, Atkinson Next als Text (durchgestrichene Null in Preisen).

**Stimme (vom Nutzer bestätigt):** Barkley spricht in kurzen Sätzen mit Hundelaut vorne („Grrr. This one smells like trouble.“, „Woof. Nothing smells off.“) und danach einem klaren Satz. Gilt für Urteile, Laden, leere Zustände, Fehler, Push.

**4 Urteilsfarben — entschieden 09.12.2026: „Barkley bellt laut, wedelt leise“**
- **High risk:** volle Fläche `#C8321F`, Schrift weiß (5,3:1) — im Bericht, in Listen-Marken und beim roten Grund in „Why“.
- **Medium risk:** Fläche `#F6E8C6`, Schrift `#6E4C00` (6,4:1). **Low risk:** Fläche `#D8EDDD`, Schrift `#1D5E33` (6,2:1). **No data:** Fläche `#E8E6E0`, Schrift `#5F5C55` (5,3:1).
- Nur High ist laut: ein voll grünes Low würde „sicher“ behaupten. Mit Grün-Schwäche (simuliert) sahen vier helle Flächen bei High/Low/No data fast gleich aus; die volle rote Fläche bleibt erkennbar.
- **Farbe nie allein:** je Urteil eigenes Zeichen (Achteck mit !, Dreieck, Haken im Kreis, Fragezeichen im Kreis), Wort, Pose, Vibration. Kein Farbpunkt ohne Wort.
- Urteils-Fläche wie Snokks HeroCard: oben links Zeichen + „Checked just now“, oben rechts „23 of 100“, Bild (Pose), Urteil 40, Barkleys Satz 22, ein Satz Erklärung.
- Barkleys Sätze: High „Grrr. This one smells like trouble.“ · Medium „Hmm. Something smells a bit funny.“ · Low „Woof. Nothing smells off.“ · No data „Huh? I can't pick up a scent.“
- Rot außerhalb eines Urteils nur für Zerstörendes: `#9A2416` als Schrift auf grauer Fläche, nie gefüllt.

**5 Form und Maße — entschieden 09.12.2026: Snokks Raster, vier Abweichungen**
- Bleibt wie Snokk (bewährt, kein Grund zu ändern): Raster 4; Abstände 4/8/12/16/20 (Seitenrand)/24 (Gruppen)/32 (Abschnitte); Ecken rund (Knöpfe, Marken, Avatare, Leiste, Umschalter), 32 große Flächen, 20 Karten/Eingabefeld/Chart, 12 klein, innen = außen − Abstand; Mindestmaße Tippfläche 48, Zeile 64, Hauptknopf 56 volle Breite, kleiner Knopf 44, Eingabefeld 56, Umschalter 44, Leiste 64, Kopf-Kreis 48, Zeilen-Kreis 40, Marke 28; flach, Schatten nur Leiste (10↓/30/10 %) und Sheet (8↑/40/16 %, 40 % Abdunklung); Linien 1 pt nur zwischen Zeilen ab dem Text; feste Knopf-Leiste unten, Inhalt blendet darunter aus.
- **Abweichung 1 — Urteil ohne Scrollen:** Kopf-Gruppe (Titel, Marken neben Barkley auf der Urteils-Fläche, Nachahmer-Banner darunter) nur 16 auseinander, Erklärung höchstens 2 Zeilen (API-Wunsch H). Danach Abschnitte im Abstand 32. Geprüft: passt mit Banner über die Knopf-Leiste.
- **Abweichung 2 — Token-Bilder klein:** 20 in Marke, 28 auf Karten, 40 in Zeilen, nie größer, nie als großes Bild. Neben dem Namen immer die Adresse (Mono). Nachahmer kopieren Logos, nicht Adressen.
- **Abweichung 3 — Marktzahlen ohne Urteilsfarbe:** Kursänderung schwarz mit Pfeil; Balken und Chart Schwarz/Grau.
- **Abweichung 4 — Gewichtung Text/Zahlen** (aus Schritt 3).
- Barkley-Größen: siehe Schritt 6 (lehnend 176/160/132, Kreis 160). Daten: Balken 12 hoch rund, Chart 160 hoch Linie 2,5, Kennzahlen als 2×2-Karten.
- Bericht-Abschnitte in dieser Reihenfolge: Kopf-Gruppe → Why (3 Zeilen + „See all 11 checks“ als kleiner grauer Knopf) → Who owns it → Price and market (2×2, Kauf/Verkauf-Balken, Umschalter 24h/7d/30d, Chart) → Recent trades → Links → Fuß (Checked at, Refresh, Not financial advice, Data by CoinGecko API).

**6 Barkley und Symbole — entschieden 09.12.2026 (überarbeitet nach Feedback: zu klein, wirkte eingeklebt)**
- **Barkley v3 (nach Feedback „sieht low quality aus, nicht wie Duolingo“): selbst gezeichnete Vektor-Illustration mit Licht und Schatten**, kein KI-Bild. Regel: jedes Material drei Töne (Grund, Schatten, Glanz), Licht von links oben, keine Umrisse. Fell `#D18B48`/`#AF6A31`/`#E6AA6A`, Ohr `#7B4526`/`#5C3119`/`#955A32`, Weiß `#FFF9F0`/`#EADDC8`, Augen mit Augapfel weiß, Iris `#4B2C17`, Pupille `#1E1915`, zwei Lichtpunkte, Lid-Schatten; Nase mit Glanz und Nasenlöchern; Wangen-Fellbüschel; Halsband Collar Blue mit Schattenkante `#527FE6`, Naht `#B5CBFF`, Ring + Marke mit Pfotenprägung (`#E4DFD4`/`#BDB6A8`); weiße Pfoten mit Zehen; Zunge `#EE8590`/`#D56873`.
- **v4 (nach „perfektionieren“): Kopf leicht gedreht**, Barkley schaut nach links in die Seite (Gesicht 8–11 Einheiten nach links verschoben, fernes Auge/Ohr schmaler). **Locke** auf dem Kopf als Erkennungszeichen. **Körpersprache über die Pfoten:** hello winkt (gehobenes Bein links), skeptic stützt das Kinn auf, confused kratzt sich am Kopf, growl packt die Kante + gesträubtes Nackenfell + Kopf gesenkt, sleep legt das Kinn auf die Pfoten.
- Schwarzer Beagle-Sattel bewusst weggelassen: von vorne las er sich wie eine Jacke. Beagle erkennt man an Blesse, weißer Schnauze, langen braunen Ohren (und der weißen Rutenspitze beim Wedeln).
- **Duftspur-Motiv auf jeder Bühne:** gepunktete Kurve (Strich 3,2, Punktabstand 9) mit zwei kleinen Pfotenabdrücken, führt von links unten zu Barkleys Nase. Farbe: auf Blau Weiß 42 %, auf Rot Weiß 20 %, auf hellen Bühnen Tinte 9 %.
- **Integration (der eigentliche Punkt):**
  1. **Barkley lehnt auf Flächen:** Kopf über der oberen Kante rechts, Vorderpfoten auf der Kante, Körper hinter der Fläche. Datei `barkley-<pose>.svg`, viewBox `-30 -10 260 180`, Kante bei y = 150 (Pfoten ragen 16 darüber). Platzierung: Breite `w`, Abstand über der Fläche = `w × 160 / 260`, rechts 12 eingerückt, Barkley über der Fläche (z-Index), Inhalt der Fläche darunter in voller Breite.
  2. **Links neben dem Kopf steht, was zur Fläche gehört** (Bericht: Token-Marke, Adresse, Alter; Startseite: „Radar“ + „Last hour“). Kein Loch.
  3. **Allein im Kreis:** `barkley-<pose>-portrait.svg` (viewBox `0 0 200 200`) im Kreis 160 auf leeren und Fehler-Seiten; App-Icon = Porträt eng geschnitten (viewBox `26 8 148 148`) auf Collar Blue.
  4. **Höchstens ein Barkley pro Bildschirm.** Kein Kopf-Avatar auf der Startseite.
  - Größen lehnend: 176 Urteil, 160 Radar, 132 kleinere Flächen.
  - Bericht-Reihenfolge oben: Kopf (Zurück + Name) → [Marken links | Barkley rechts] auf der Urteils-Fläche → Nachahmer-Banner → Abschnitte.
- Quelle: `assets/barkley/make.py` erzeugt alle Dateien (`lean` und `portrait` je Pose). Maße nur dort ändern. In der App über `react-native-svg`; Teile einzeln animierbar (Schritt 8).
- Posen: hello (Welcome, App-Icon) · sniff (Laden) · wag (Low, Erfolg) · skeptic (Medium) · growl (High) · alarm (Radar, Barks, Push) · confused (No data, Fehler) · sleep (leer).
- **Symbole: Phosphor, Schnitt bold**, aktiver Tab fill; nur benutzte Pfade in der App. Tabs: Check = `paw-print`, Wallet = `wallet`, Profile = `user-circle`. Urteile: High `warning-octagon`, Medium `warning`, Low `check-circle`, No data `question`. Weitere: `magnifying-glass`, `scan`, `clipboard-text`, `bell`, `export`, `arrow-left`, `caret-right`, `arrow-square-out`, `arrow-down`, `globe`, `x`. Größen 14/18/20/22/28. Keine Emojis.

**7 Komposition — entschieden 09.12.2026 (nach Feedback: „Bausteine reingedumpt, keine Harmonie“)**
Jeder Bildschirm ist ein Bild, nicht ein Stapel Bausteine:
1. **Bühne, dann Papier.** Oben eine farbige Bühne über die ganze Breite bis unter die Statusleiste (Statusleiste in der Bühnenfarbe), darauf die eine Aussage. Darunter Papier `#F4F3EF` mit Zeilen. Keine zweite Bühne.
2. **Bühnenfarbe = Bedeutung.** Check: Collar Blue. Bericht: Urteilsfarbe (High volle Fläche `#C8321F` mit weißer Schrift; Medium/Low/No data ihre helle Fläche mit dunkler Schrift). Wallet: Farbe des schlimmsten Urteils in der Wallet.
3. **Barkley lehnt auf dem, womit man arbeitet.** Check: auf dem Suchfeld, das über der Bühnenkante schwebt (halb Bühne, halb Papier; Schatten 8↓/24/10 %). Bericht und Wallet: auf dem Papier-Blatt, das mit Ecke 32 oben 32 in die Bühne ragt. Barkley 150 breit, 12 vom rechten Rand; links daneben steht der Bühnentext (Barkleys Satz max. 176 breit).
4. **Zeilen statt Kästen.** Unter der Bühne nur Zeilen (64, Linie ab Text). Kennzahlen als Zeile 48 „Bezeichnung links (grau), Wert rechts“. Kästen nur Suchfeld, Umschalter, Chart.
5. **Eine Farbe pro Bildschirm.** Blau nur auf der Check-Bühne. Leiste neutral: aktiver Tab grau hinterlegt + gefülltes Symbol (nicht blau). Rot/Gelb/Grün nur als Urteil; Ausnahme Datenbalken der Radar-Verteilung (High `#C8321F`, Medium `#E2A72E`, Low `#2E8B4E`, immer mit Zeichen + Zahl in der Legende).
6. **Weniger Knöpfe.** Scan + Paste als Symbol-Kreise (44) im Suchfeld; Zurück + Teilen als Glas-Kreise (44, Weiß 34 % auf hellen, 16 % auf dunklen Bühnen) auf der Bühne; unten höchstens ein schwarzer Knopf oder die Leiste.
Bildschirme im Detail:
- **Check:** Bühne Blau mit Glocke (Glas) rechts, Titel „What should I sniff?“ (34, max. 210 breit) → Suchfeld „Token, wallet or link“ mit Paste/Scan, Barkley (hello) lehnt darauf → Radar: „17 of 20“ (40) + „new tokens are High risk“, Verteilungsbalken, Legende → Watching-Zeilen mit Urteils-Marke → Recently checked → Leiste.
- **Bericht:** Bühne: Zurück/Teilen, Name (34), Adresse (Mono) + Alter + „Listed/Not on CoinGecko“, Zeichen + Urteil (40) + „23 of 100“, Barkleys Satz (22) → Blatt: Kurzsatz (API H), Why-Zeilen (Nachahmer zuerst), „See all 11 checks“, Who owns it, Price and market (Kennzahl-Zeilen, Kauf/Verkauf-Balken, 24h/7d/30d, Chart), Links, Fuß → fester schwarzer Knopf „Watch this token“.
- **Wallet:** Bühne in Farbe des schlimmsten Urteils: Glas-Marke „alice.skr, Seeker verified“, Glocke, Zeichen + „3 of 14“ (40), Barkleys Satz, ein Nebensatz → Blatt: Zeile „Clean up and protect“, Umschalter High/Medium/Low mit Zahlen, Token-Zeilen (Wert + Marke) → Leiste.
- Collar Blue steht damit auf: Check-Bühne, App-Icon, Startbild, Halsband. **Nicht** auf Tabs oder Knöpfen (ersetzt die Regel aus Schritt 2).

**8 Bewegung — entschieden 10.12.2026**
- Grundleben: Atmen (Kopf 1 pt auf/ab, 3,2 s), Blinzeln (Lid fällt, ca. alle 4,6 s), Ohren wiegen ±3° versetzt (3,4 s). Nie mehr.
- Je Pose eine Bewegung: hello Pfote winkt (2,4 s) · sniff Nase zuckt + Duftlinien blenden (1,4 s) · wag Rute ±13° (0,42 s) · growl Kopf zittert ±0,9 pt (0,16 s) · alarm Kopf springt 3 pt (0,45 s) + Striche blinken · sleep Atmen langsam (3,8 s) + Zz steigen und verblassen (2,6 s) · skeptic/confused nur Grundleben.
- Auftritt eines Urteils: Laden = sniff auf Collar-Blue-Bühne → Bühne färbt sich in 320 ms in die Urteilsfarbe → Blatt fährt herein → Barkley taucht in der Urteils-Pose hinter der Kante auf (16 pt, 260 ms, federnd) → Haptik je Urteil → Punktzahl zählt in 700 ms hoch.
- Oberfläche wie Snokk: Drücken 120 ms auf 96 %, Wechsel 220 ms, Loslassen 260 ms federnd, Seiten/Sheets 320 ms. „Bewegung reduzieren“: Barkley still mit offenen Augen, nur Überblenden.
- Umsetzung in der App: `react-native-svg` + Reanimated auf benannten Teilen (Kopf, Ohren, Lider, Rute, Pfote, Nase, Zeichen). `assets/barkley/make.py` erzeugt mit `animated=True` die SMIL-Fassung für die Design-Seite; in der App wird dieselbe Gruppierung genutzt.

**Balance — entschieden 10.12.2026 (nach Feedback „wirkt zu sehr wie eine Hunde-App“): Werkzeug zuerst, Begleiter im Moment**
- **Daten führen, Barkley kommentiert.** Bühne Bericht: Token-Logo (40) + Name (28) + Ticker; Zeile mit Chip „Solana“, Adresse (Mono), Alter/Listing; Zeichen + Urteil (40) + „23 of 100“; drei Kennzahlen (Liquidity, Holders, 24 hours; Kursänderung mit Pfeil, nie in Urteilsfarbe); Barkleys Satz in einer weißen **Sprechblase** (15/700, Ecke 16, unten rechts 4 Richtung Barkley); Barkley lehnt **klein (112)** auf dem Blatt. Wallet genauso (Kennzahlen Held, App access, Empty accounts).
- **Barkley nur in Schlüsselmomenten:** Urteil, Wallet-Ergebnis, Laden (sniff), leere und Fehler-Seiten, Welcome/Barks-Erlaubnis, Push-Texte. **Nicht** auf der Check-Startseite, in Listen, Einstellungen, Profil.
- **Neutrale Oberfläche:** Check-Bühne zeigt Logo + „Barkley“, Titel „Check any Solana token“, Unterzeile „Paste an address, scan a QR code or search by name. Verdict in seconds.“ Tab Check = Lupe (`magnifying-glass`, aktiv `fill`), keine Pfote. **Duftspur/Pfotenspuren gestrichen.** Hundelaute nur in Barkleys eigenen Sätzen.
- Ersetzt: Schritt 7 Regel 3 (Barkley lehnt auf dem Suchfeld) und das Duftspur-Motiv aus Schritt 6/7.

**9 Logo — entschieden 10.12.2026: „erst ein Schild, dann ein Hund“**
- Marke = Schild, das zugleich Barkleys Kopf ist: Ohren bilden den Schildrand, Blesse und Schnauze in der Mitte, zwei Augen, Nase. Oberkante fast gerade (erste Fassung mit tiefer Delle las sich wie ein Herz).
- Farben: Schild/Ohren `#161512`, Gesicht Collar Blue `#6E9BFF`, Blesse/Schnauze Weiß, Nase/Augen `#161512`. Keine Fellfarben (wirkte wie Tierbedarf).
- Wortmarke: Marke links, 8 Abstand, „Barkley“ in Gabarito 800. Ab 16 pt lesbar.
- App-Icon: Collar Blue, darauf Schild Schwarz mit weißem Gesicht und blauer Blesse/Schnauze (schwarzes Icon ging zwischen Krypto-Apps unter).
- Dateien: `assets/brand/barkley-mark.svg`, `barkley-mark-on-blue.svg`, `app-icon.svg` (1024), Quelle `assets/brand/make_logo.py`.
- Name: Barkley.

Alle neun Gestaltungs-Schritte sind entschieden. Ansicht: https://claude.ai/artifact/PuuvVDp8TGC7ydvj3UfXa5
