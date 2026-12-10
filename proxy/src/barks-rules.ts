// Pure rules for "Barks": given the phone's last snapshot and a fresh observation, decide what to warn about.
// Designed against false alarms: a false "rug pull!" costs more trust than a late one.
import type { RiskLevel } from './risk/types'

export const RISK_LEVELS: readonly RiskLevel[] = ['low', 'medium', 'high']
const RUG_DROP_RATIO = 0.5
// Below this pool size liquidity swings are noise, not a rug.
const RUG_MIN_LIQUIDITY_USD = 1_000
// A verdict must stay better this many checks in a row before we believe it (stops medium/high flapping).
export const CALM_CHECKS_TO_RESET = 3

export interface SnapshotEntry {
  /** null = placeholder for a token that could not be checked yet. */
  risk: RiskLevel | null
  liquidityUsd: number | null
  /** The main pool the liquidity belongs to; rugs are only judged within the same pool. */
  poolAddress: string | null
  symbol: string | null
  /** Worst level the user has already been warned about (debounce). */
  alertedRisk: RiskLevel | null
  /** Consecutive checks below `alertedRisk`. */
  calmChecks: number
}

export type Snapshot = Record<string, SnapshotEntry>

export interface Observation {
  risk: RiskLevel
  liquidityUsd: number | null
  poolAddress: string | null
  symbol: string | null
  /** False when the verdict rests on too little data; such a verdict never triggers a "got worse" bark. */
  confident?: boolean
}

export type BarkKind = 'new_token' | 'rug_alert' | 'verdict_change'

export interface Bark {
  /** Derived from the state change, so a retried request yields the same id (the app dedupes on it). */
  id: string
  kind: BarkKind
  mint: string
  title: string
  body: string
  createdAt: string
  /** Deep link into the app's token report. */
  url: string
}

const RISK_WORDS: Record<RiskLevel, string> = { high: 'high risk', medium: 'medium risk', low: 'low risk' }
const rank = (risk: RiskLevel): number => RISK_LEVELS.indexOf(risk)

export const PLACEHOLDER: SnapshotEntry = {
  risk: null,
  liquidityUsd: null,
  poolAddress: null,
  symbol: null,
  alertedRisk: null,
  calmChecks: 0,
}

export interface StepInput {
  mint: string
  before: SnapshotEntry | undefined
  now: Observation
  firstRun: boolean
  inWallet: boolean
  at: Date
}

export interface StepResult {
  entry: SnapshotEntry
  barks: Bark[]
}

function makeBark(kind: BarkKind, id: string, mint: string, title: string, body: string, at: Date): Bark {
  return {
    id: `${kind}:${mint}:${id}`,
    kind,
    mint,
    title,
    body,
    createdAt: at.toISOString(),
    url: `barkley://token/${mint}`,
  }
}

function fresh(now: Observation): SnapshotEntry {
  const { risk, liquidityUsd, poolAddress, symbol } = now
  return { risk, liquidityUsd, poolAddress, symbol, alertedRisk: risk, calmChecks: 0 }
}

/** Same pool, both values known, a real pool before, and at least half of it gone. */
function isRug(before: SnapshotEntry, now: Observation): boolean {
  if (!before.poolAddress || before.poolAddress !== now.poolAddress) return false
  if (before.liquidityUsd === null || before.liquidityUsd < RUG_MIN_LIQUIDITY_USD) return false
  return now.liquidityUsd !== null && now.liquidityUsd <= before.liquidityUsd * RUG_DROP_RATIO
}

function firstSighting({ mint, now, firstRun, inWallet, at }: StepInput): StepResult {
  const barks: Bark[] = []
  if (!firstRun && inWallet && now.risk !== 'low') {
    const name = now.symbol ?? 'A token'
    const body = `Barkley sniffed it: ${RISK_WORDS[now.risk]}. Don't interact before you check it.`
    barks.push(makeBark('new_token', now.risk, mint, `${name} landed in your wallet`, body, at))
  }
  return { entry: fresh(now), barks }
}

/** One token, one check: the next snapshot entry plus any barks. */
export function step(input: StepInput): StepResult {
  const { mint, before, now, at } = input
  // Unknown before (or only a placeholder from a failed check): establish a baseline, never call it "new" by mistake.
  if (!before) return firstSighting(input)
  if (before.risk === null) return { entry: fresh(now), barks: [] }

  const name = now.symbol ?? before.symbol ?? 'A token'
  const barks: Bark[] = []
  const rug = isRug(before, now)
  if (rug) {
    const body = 'More than half of the trading pool is gone. This can be a rug pull.'
    const id = `${before.poolAddress}:${Math.round(before.liquidityUsd ?? 0)}`
    barks.push(makeBark('rug_alert', id, mint, `${name}: liquidity crashed`, body, at))
  }

  let alertedRisk = before.alertedRisk ?? before.risk
  let calmChecks = before.calmChecks
  if (now.confident === false && rank(now.risk) > rank(alertedRisk)) {
    // "Medium because data is missing" is not news (e.g. the per-request RPC budget ran out for this token):
    // wait for a check with enough data before telling the user something got worse.
  } else if (rank(now.risk) > rank(alertedRisk)) {
    // A rug already explains the worse verdict; one alert per event.
    if (!rug) {
      const body = `It was ${RISK_WORDS[alertedRisk]}. Something changed for the worse.`
      barks.push(
        makeBark(
          'verdict_change',
          `${alertedRisk}>${now.risk}`,
          mint,
          `${name} is now ${RISK_WORDS[now.risk]}`,
          body,
          at,
        ),
      )
    }
    alertedRisk = now.risk
    calmChecks = 0
  } else if (rank(now.risk) < rank(alertedRisk)) {
    calmChecks += 1
    if (calmChecks >= CALM_CHECKS_TO_RESET) {
      if (alertedRisk === 'high') {
        const body = `It was ${RISK_WORDS[alertedRisk]} and stayed better for a while.`
        barks.push(makeBark('verdict_change', `${alertedRisk}>${now.risk}`, mint, `${name} looks better now`, body, at))
      }
      alertedRisk = now.risk
      calmChecks = 0
    }
  } else {
    calmChecks = 0
  }

  // Missing pool data is "unknown", not "zero": keep the last known pool so a data hiccup cannot fake a rug later.
  const poolKnown = now.poolAddress !== null && now.liquidityUsd !== null
  return {
    entry: {
      risk: now.risk,
      liquidityUsd: poolKnown ? now.liquidityUsd : before.liquidityUsd,
      poolAddress: poolKnown ? now.poolAddress : before.poolAddress,
      symbol: now.symbol ?? before.symbol,
      alertedRisk,
      calmChecks,
    },
    barks,
  }
}
