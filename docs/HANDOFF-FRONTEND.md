# Übergabe an die Frontend-Session — Barkley

Stand: 09.12.2026 abends. Lies zuerst diese Datei, dann `docs/API.md`.
Projektkontext (Recherche, Hackathon-Regeln, Gesamtplan): `C:\Users\datob\Crypto Project\07-superteam-earn\BUILD-PLAN.md`
und `…\07-superteam-earn\research\02-long-tail-hackathon.md`.

## Worum es geht
**Barkley** = Android-App (Expo/React Native, TypeScript) für den **Long Tail Hackathon, Track „Seeker Mobile Apps“**
(Abgabe **15.12.2026 23:59 UTC**). Ein Spürhund-Maskottchen „beschnüffelt“ Solana-Tokens, bevor man sie kauft:
Ampel-Urteil (low/medium/high risk) + Gründe in Klartext, basierend auf CoinGecko-Onchain-Daten.
Nutzer ist Krypto-Anfänger, Erklärungen an ihn auf Deutsch; App-Texte auf Englisch.

## Aufteilung der Sessions
| Session | Darf ändern | Nur lesen |
|---|---|---|
| **Frontend (du)** | `src/`, `app.json`, `plugins/`, `assets/`, `android/` (generiert), App-`package.json` | `docs/API.md`, `proxy/src/risk/types.ts` |
| **Backend** | `proxy/`, `docs/API.md` | — |

Neue Daten nötig → Eintrag in `docs/API-REQUESTS.md`, Nutzer gibt der Backend-Session Bescheid. **Nichts in `proxy/` ändern.**
Gegenrichtung: Die Backend-Session schreibt Befunde/Wünsche ans Frontend in **`docs/FRONTEND-REQUESTS.md`** — regelmäßig hineinschauen.

## Seiten sind frei gestaltbar
Die jetzigen Bildschirme sind ein erster Wurf und dürfen umgebaut, ersetzt oder gelöscht werden:
- Tab **Check** (`src/app/(check)/`): Suche / Einfügen / QR-Scan → Bericht `token/[mint]`
- Tab **My tokens** (`src/app/holdings/`): Wallet verbinden oder Adresse eingeben → alle Tokens prüfen
- Tab **Wallet** + **Settings**: aus der offiziellen Vorlage
- Tab **Tools** (Vorlage, Entwickler-Aktionen): versteckt (`href: null`)
Feature-Code: `src/features/barkley/` (Report, Receipt/Signieren, Holdings, UI-Bausteine, API-Client + Hooks).

## Pflicht-Anforderungen des Tracks (nicht verletzen!)
1. **Native App** aus offiziellem Template (✅ `expo-kit-wallet`). Keine Web-Wrapper/PWA.
2. **Wallet-Flow:** Verbinden **und Signieren** über Mobile Wallet Adapter muss funktionieren — die Jury testet das selbst,
   auch im Emulator mit „Fake Wallet“ und ohne Guthaben. Darum gibt es „Sign receipt (free)“ (signMessage, kostet nichts).
3. **Kein API-Key in der APK** — alle Daten über den Proxy (`EXPO_PUBLIC_BARKLEY_API_URL`).
4. **„Data by CoinGecko API“** sichtbar überall, wo Daten gezeigt werden (`ui/attribution.tsx`).
5. CoinGecko-Daten müssen den Kern des Produkts bilden.
6. Bonus: SKR / Seeker Genesis Token (Template zeigt .skr-Domain + Badge) und dApp-Store-Reife.
Jury-Kriterien: Usefulness, CoinGecko data at work, Execution (läuft aus README), Solana integration, Design & 3-Min-Demo.

## Maskottchen „Barkley“
Freundlicher Spürhund, App-Identität. Ideen: App-Icon, Ladezustand („Barkley is sniffing…“),
Reaktion pro Urteil (wedelt bei low, knurrt bei high), leere Zustände. Noch nicht umgesetzt; Icon/Splash sind noch Template.

## Entwickeln
```powershell
# 1) Backend lokal (eigenes Terminal) — Key liegt schon in proxy\.dev.vars
cd C:\dev\barkley\proxy; npx wrangler dev --port 8787
# 2) Handy per USB, Ports durchreichen
adb reverse tcp:8081 tcp:8081; adb reverse tcp:8787 tcp:8787
# 3) Metro-Server (Hot Reload; App auf dem Handy öffnen)
cd C:\dev\barkley; npm run dev
# Typprüfung
npx tsc --noEmit
```
`.env` (lokal, nicht im Git) enthält `EXPO_PUBLIC_BARKLEY_API_URL=http://127.0.0.1:8787`; Vorlage `.env.example`.
Neu bauen ist **nur** nötig, wenn ein natives Paket dazukommt oder `app.json`-Plugins sich ändern — sonst reicht Hot Reload.

## Android-Build unter Windows (hart erkämpft — bitte so lassen)
- Projekt **muss** in `C:\dev\barkley` liegen (kurzer Pfad ohne Leerzeichen).
- `plugins/with-short-native-build-path.js` setzt `CMAKE_OBJECT_PATH_MAX=240` und den CMake-Staging-Ordner `C:/cxx/barkley`,
  sonst scheitert ninja an der 260-Zeichen-Grenze (Datei in react-native-gesture-handler hatte 303 Zeichen). Nicht entfernen.
- Der PC hat wenig RAM. Nach jedem `npx expo prebuild -p android` diese Zeilen ans Ende von `android/gradle.properties` hängen
  (prebuild überschreibt sie):
  ```
  org.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m
  org.gradle.parallel=false
  org.gradle.workers.max=2
  kotlin.daemon.jvmargs=-Xmx1024m
  reactNativeArchitectures=arm64-v8a
  ```
  Achtung: die Datei endet ohne Zeilenumbruch. Erst eine leere Zeile anhängen, sonst klebt die erste Zeile an
  `expo.inlineModules.watchedDirectories=[]` und `:expo:generateInlineModules` scheitert mit einem JSON-Fehler.
  `reactNativeArchitectures=arm64-v8a` **nur für Test-Builds** — die finale Jury-APK braucht zusätzlich `x86_64` (Emulator).
- Bauen: `cd C:\dev\barkley\android; .\gradlew.bat assembleDebug` (läuft im Hintergrund, ~3 Min. inkrementell, erster Lauf ~15 Min.)
- APK: `android\app\build\outputs\apk\debug\app-debug.apk` → `adb install -r <apk>`
- Vor dem Build ggf. Docker/WSL beenden (`wsl --shutdown`), sonst reicht der Speicher nicht.

## Offene Frontend-Aufgaben (Vorschlag)
1. App auf dem Handy testen: Suche, Bericht, Chart, QR-Scan, Wallet verbinden (Phantom/Solflare), „Sign receipt“.
2. Seitenstruktur festlegen (frei), fehlende Daten in `API-REQUESTS.md`.
3. Maskottchen: Icon, Splash, Zustände.
4. Feinschliff UX für Laien, leere/Fehler-Zustände.
5. Finale APK (arm64 + x86_64), Screenshots, README-Abschnitt, Demo-Video (Nutzer).
