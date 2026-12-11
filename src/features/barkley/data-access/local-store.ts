// Everything the app remembers between launches: recent checks, watchlist, flags, prefs and the barks inbox.
// All values are JSON; corrupt or missing data always falls back to a sane default instead of throwing.
import type { Bark, BarkKind, BarksSnapshot, RiskLevel } from './barkley-api'
import {
  asArray,
  asBoolean,
  asNullableString,
  asNumber,
  asString,
  createStoredValue,
  isRecord,
  useStoredValue,
} from './mmkv-store'

export const MAX_RECENT = 20
export const MAX_INBOX = 100

const RISK_LEVELS: readonly RiskLevel[] = ['low', 'medium', 'high']
const BARK_KINDS: readonly BarkKind[] = ['new_token', 'rug_alert', 'verdict_change']

function asRisk(value: unknown): RiskLevel {
  return RISK_LEVELS.includes(value as RiskLevel) ? (value as RiskLevel) : 'medium'
}

export interface RecentCheck {
  mint: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  risk: RiskLevel
  score: number
  /** ISO timestamp. */
  checkedAt: string
}

export interface WatchedToken {
  mint: string
  name: string | null
  symbol: string | null
  imageUrl: string | null
  lastRisk: RiskLevel
  lastScore: number
  /** ISO timestamp. */
  addedAt: string
  /** True once the verdict moved since it was added or last looked at. */
  changed: boolean
}

export interface AppFlags {
  /** Barkley asked for alerts once (Android's dialogue, or the onboarding's question); he does not ask by himself again. */
  alertsAsked: boolean
  welcomeSeen: boolean
}

export interface BarkPrefs {
  newTokens: boolean
  rugAlerts: boolean
  verdictChanges: boolean
  clipboardCheck: boolean
}

export interface InboxBark extends Bark {
  read: boolean
}

export interface BarksState {
  /** Stored verbatim — it carries the server's debounce fields and goes back unchanged. */
  snapshot: BarksSnapshot | null
  /** ISO timestamp of the last successful check. */
  lastCheckedAt: string | null
}

export const DEFAULT_PREFS: BarkPrefs = {
  clipboardCheck: true,
  newTokens: true,
  rugAlerts: true,
  verdictChanges: true,
}

function parseRecent(raw: unknown): RecentCheck[] {
  return asArray(raw)
    .filter(isRecord)
    .filter((entry) => typeof entry.mint === 'string' && entry.mint.length > 0)
    .map((entry) => ({
      checkedAt: asString(entry.checkedAt, new Date(0).toISOString()),
      imageUrl: asNullableString(entry.imageUrl),
      mint: asString(entry.mint),
      name: asNullableString(entry.name),
      risk: asRisk(entry.risk),
      score: asNumber(entry.score),
      symbol: asNullableString(entry.symbol),
    }))
    .slice(0, MAX_RECENT)
}

function parseWatchlist(raw: unknown): WatchedToken[] {
  return asArray(raw)
    .filter(isRecord)
    .filter((entry) => typeof entry.mint === 'string' && entry.mint.length > 0)
    .map((entry) => ({
      addedAt: asString(entry.addedAt, new Date(0).toISOString()),
      changed: asBoolean(entry.changed),
      imageUrl: asNullableString(entry.imageUrl),
      lastRisk: asRisk(entry.lastRisk),
      lastScore: asNumber(entry.lastScore),
      mint: asString(entry.mint),
      name: asNullableString(entry.name),
      symbol: asNullableString(entry.symbol),
    }))
}

function parseFlags(raw: unknown): AppFlags {
  const record = isRecord(raw) ? raw : {}
  return { alertsAsked: asBoolean(record.alertsAsked), welcomeSeen: asBoolean(record.welcomeSeen) }
}

function parsePrefs(raw: unknown): BarkPrefs {
  const record = isRecord(raw) ? raw : {}
  return {
    clipboardCheck: asBoolean(record.clipboardCheck, DEFAULT_PREFS.clipboardCheck),
    newTokens: asBoolean(record.newTokens, DEFAULT_PREFS.newTokens),
    rugAlerts: asBoolean(record.rugAlerts, DEFAULT_PREFS.rugAlerts),
    verdictChanges: asBoolean(record.verdictChanges, DEFAULT_PREFS.verdictChanges),
  }
}

function parseInbox(raw: unknown): InboxBark[] {
  return asArray(raw)
    .filter(isRecord)
    .filter((entry) => typeof entry.id === 'string' && entry.id.length > 0)
    .map((entry) => ({
      body: asString(entry.body),
      createdAt: asString(entry.createdAt, new Date(0).toISOString()),
      id: asString(entry.id),
      kind: BARK_KINDS.includes(entry.kind as BarkKind) ? (entry.kind as BarkKind) : 'verdict_change',
      mint: asString(entry.mint),
      read: asBoolean(entry.read),
      title: asString(entry.title),
      url: asString(entry.url),
    }))
    .slice(0, MAX_INBOX)
}

/** Ids the Alerts tab has already put on screen. Capped like the inbox they come from. */
function parseSeen(raw: unknown): string[] {
  return asArray(raw)
    .filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
    .slice(0, MAX_INBOX)
}

function parseBarksState(raw: unknown): BarksState {
  const record = isRecord(raw) ? raw : {}
  return {
    lastCheckedAt: asNullableString(record.lastCheckedAt),
    snapshot: isRecord(record.snapshot) ? (record.snapshot as BarksSnapshot) : null,
  }
}

const recentStore = createStoredValue<RecentCheck[]>('barkley:recent', parseRecent)
const watchlistStore = createStoredValue<WatchedToken[]>('barkley:watchlist', parseWatchlist)
const flagsStore = createStoredValue<AppFlags>('barkley:flags', parseFlags)
const prefsStore = createStoredValue<BarkPrefs>('barkley:prefs', parsePrefs)
const inboxStore = createStoredValue<InboxBark[]>('barkley:barks:inbox', parseInbox)
const seenStore = createStoredValue<string[]>('barkley:barks:seen', parseSeen)
const barksStateStore = createStoredValue<BarksState>('barkley:barks:state', parseBarksState)

// --- pure list operations (no storage access, easy to test) ---

/** Newest first, one entry per mint, at most `MAX_RECENT`. */
export function withRecent(list: readonly RecentCheck[], entry: RecentCheck): RecentCheck[] {
  return [entry, ...list.filter((item) => item.mint !== entry.mint)].slice(0, MAX_RECENT)
}

export function withWatched(list: readonly WatchedToken[], entry: WatchedToken): WatchedToken[] {
  return [entry, ...list.filter((item) => item.mint !== entry.mint)]
}

/** Sort key for a timestamp; an unreadable one sorts last instead of poisoning the comparison with NaN. */
function sortTime(iso: string): number {
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? 0 : ms
}

/** Newest first, deduplicated by `id` (the stored copy wins, so the `read` flag survives), at most `MAX_INBOX`. */
export function mergeInbox(current: readonly InboxBark[], incoming: readonly Bark[]): InboxBark[] {
  const known = new Set(current.map((item) => item.id))
  const fresh: InboxBark[] = incoming.filter((bark) => !known.has(bark.id)).map((bark) => ({ ...bark, read: false }))
  const seen = new Set<string>()
  return [...fresh, ...current]
    .filter((item) => (seen.has(item.id) ? false : seen.add(item.id)))
    .sort((a, b) => sortTime(b.createdAt) - sortTime(a.createdAt))
    .slice(0, MAX_INBOX)
}

// --- recent checks ---

export const getRecentChecks = (): RecentCheck[] => recentStore.get()
export const addRecentCheck = (entry: RecentCheck): void => recentStore.update((list) => withRecent(list, entry))
export const clearRecentChecks = (): void => recentStore.set([])
export const useRecentChecks = (): RecentCheck[] => useStoredValue(recentStore)

// --- watchlist ---

export const getWatchlist = (): WatchedToken[] => watchlistStore.get()
export const isWatched = (mint: string): boolean => watchlistStore.get().some((item) => item.mint === mint)
export const addToWatchlist = (entry: WatchedToken): void => watchlistStore.update((list) => withWatched(list, entry))
export const removeFromWatchlist = (mint: string): void =>
  watchlistStore.update((list) => list.filter((item) => item.mint !== mint))
export const useWatchlist = (): WatchedToken[] => useStoredValue(watchlistStore)

/** Records a fresh verdict for a watched token; `changed` turns true when the risk level moved. */
export function updateWatched(mint: string, risk: RiskLevel, score: number): void {
  watchlistStore.update((list) =>
    list.map((item) =>
      item.mint === mint
        ? { ...item, changed: item.changed || item.lastRisk !== risk, lastRisk: risk, lastScore: score }
        : item,
    ),
  )
}

export const clearWatchedChange = (mint: string): void =>
  watchlistStore.update((list) => list.map((item) => (item.mint === mint ? { ...item, changed: false } : item)))

// --- flags ---

export const getWelcomeSeen = (): boolean => flagsStore.get().welcomeSeen
export const setWelcomeSeen = (seen: boolean): void => flagsStore.update((flags) => ({ ...flags, welcomeSeen: seen }))
export const useWelcomeSeen = (): boolean => useStoredValue(flagsStore).welcomeSeen
export const getAlertsAsked = (): boolean => flagsStore.get().alertsAsked
export const setAlertsAsked = (): void => flagsStore.update((flags) => ({ ...flags, alertsAsked: true }))

// --- prefs ---

export const getBarkPrefs = (): BarkPrefs => prefsStore.get()
export const setBarkPrefs = (patch: Partial<BarkPrefs>): void => prefsStore.update((prefs) => ({ ...prefs, ...patch }))
export const useBarkPrefs = (): BarkPrefs => useStoredValue(prefsStore)

// --- barks inbox ---

export const getBarksInbox = (): InboxBark[] => inboxStore.get()
export const addBarksToInbox = (barks: readonly Bark[]): void => inboxStore.update((list) => mergeInbox(list, barks))
export const markBarkRead = (id: string): void =>
  inboxStore.update((list) => list.map((item) => (item.id === id ? { ...item, read: true } : item)))
export const clearBarksInbox = (): void => {
  inboxStore.set([])
  seenStore.set([])
}
export const useBarksInbox = (): InboxBark[] => useStoredValue(inboxStore)

/**
 * The badge on the Alerts tab counts barks the Alerts tab has not shown yet, not every unread one: opening the tab
 * answers the dot, while each row keeps its own unread mark until it is opened.
 */
export function markBarksSeen(ids: readonly string[]): void {
  const current = seenStore.get()
  if (current.length === ids.length && current.every((id, at) => id === ids[at])) return
  // The inbox ids replace the list instead of growing it, so ids that fell out of the inbox leave with them.
  seenStore.set([...ids].slice(0, MAX_INBOX))
}

export function useUnseenBarkCount(): number {
  const inbox = useStoredValue(inboxStore)
  const seen = new Set(useStoredValue(seenStore))
  return inbox.filter((item) => !item.read && !seen.has(item.id)).length
}

// --- barks snapshot ---

export const getBarksState = (): BarksState => barksStateStore.get()
export const setBarksState = (state: BarksState): void => barksStateStore.set(state)
export const useBarksState = (): BarksState => useStoredValue(barksStateStore)

// --- the wallet the background check reads ---

/**
 * The connected wallet's address, for the background check: it runs without React and without the wallet
 * provider, so it cannot ask the wallet app who is signed in. Null when no wallet is connected.
 */
const ownerStore = createStoredValue<string | null>('barkley:barks:owner', asNullableString)

export const getWatchedOwner = (): string | null => ownerStore.get()
/**
 * Another wallet also forgets the snapshot: it lists the old wallet's tokens, so every token of the new one
 * would bark as "new". The next check starts fresh, and a first check never barks.
 */
export const setWatchedOwner = (owner: string | null): void => {
  if (ownerStore.get() === owner) return
  ownerStore.set(owner)
  barksStateStore.set({ lastCheckedAt: null, snapshot: null })
}
