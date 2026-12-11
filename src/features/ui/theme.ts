// The design values, from docs/FRONTEND-PLAN.md section 10. No screen or component writes a colour, size or duration itself.
import type { TextStyle } from 'react-native'

import type { RiskLevel } from '@/features/barkley/data-access/barkley-api'
import type { BarkleyPose } from '@/features/ui/barkley-art'

export const color = {
  paper: '#F4F3EF',
  surface: '#E8E6E0',
  surfacePressed: '#DCDAD3',
  ink: '#161512',
  inkPressed: '#2E2C27',
  muted: '#77746C',
  line: '#E0DED7',
  white: '#FFFFFF',
  /** Collar Blue: only as a fill with black text. Check stage, app icon, Barkley's collar. Never on buttons or tabs. */
  brand: '#6E9BFF',
  high: '#C8321F',
  highInk: '#9A2416',
  highSoft: '#FFE4DE',
  midTint: '#F6E8C6',
  midInk: '#6E4C00',
  lowTint: '#D8EDDD',
  lowInk: '#1D5E33',
  unkTint: '#E8E6E0',
  unkInk: '#5F5C55',
  /**
   * The filled badge on an alert row: dark enough to carry a white glyph, so the sign reads at 20px
   * (alerts_list.py). The amber is darker than `dataMid`, which white would disappear on.
   */
  badgeHigh: '#C8321F',
  badgeMid: '#B7791F',
  badgeLow: '#2E8B4E',
  /** Data bars only (radar distribution), always with sign and number. */
  dataHigh: '#C8321F',
  dataMid: '#E2A72E',
  dataLow: '#2E8B4E',
  glassOnLight: 'rgba(255,255,255,0.34)',
  glassOnDark: 'rgba(255,255,255,0.16)',
  scrim: 'rgba(22,21,18,0.4)',
  /** The floating dock, measured from the reference: white at 96 %. */
  dock: 'rgba(255,255,255,0.96)',
} as const

/** Grid of 4. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, group: 24, section: 32 } as const

export const radius = { full: 999, xl: 32, lg: 20, md: 12 } as const

export const size = {
  tap: 48,
  row: 64,
  kvRow: 48,
  button: 56,
  buttonSmall: 44,
  field: 56,
  segmented: 44,
  dock: 64,
  glass: 44,
  rowIcon: 40,
  pill: 28,
  tokenRow: 40,
  tokenStage: 40,
  /** Barkley standing on the sheet edge (width). */
  barkleyLean: 112,
  barkleyCircle: 160,
} as const

export const font = {
  text: 'Gabarito_500Medium',
  textSemi: 'Gabarito_600SemiBold',
  textBold: 'Gabarito_700Bold',
  display: 'Gabarito_800ExtraBold',
  mono: 'AtkinsonHyperlegibleMono_500Medium',
} as const

// Fixed steps; a new role takes an existing step, never a new size.
export const type = {
  big: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.4 },
  verdict: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.4 },
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.34 },
  /** The verdict on the token page's card: one line, the biggest thing on that page. */
  verdictCard: { fontFamily: font.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.5 },
  name: { fontFamily: font.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.28 },
  /** The price over the chart. */
  price: { fontFamily: font.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.3 },
  /** A token's own name beside its logo, with the symbol small next to it. */
  tokenName: { fontFamily: font.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.3 },
  voice: { fontFamily: font.display, fontSize: 22, lineHeight: 27 },
  score: { fontFamily: font.display, fontSize: 22, lineHeight: 27 },
  button: { fontFamily: font.textSemi, fontSize: 17, lineHeight: 22 },
  metric: { fontFamily: font.textBold, fontSize: 17, lineHeight: 22 },
  rowTitle: { fontFamily: font.textSemi, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: font.text, fontSize: 16, lineHeight: 22 },
  /** The head over a block of the token page: "Why", "Price and market", "Links". */
  head: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20 },
  bubble: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20 },
  /** The title of a coloured row or box ("Not the real BONK", "No trading pool yet"). */
  boxTitle: { fontFamily: font.textBold, fontSize: 15.5, lineHeight: 20 },
  /** Barkley's line under the verdict. */
  cardVoice: { fontFamily: font.textSemi, fontSize: 15.5, lineHeight: 20 },
  /** The word in a link pill. */
  pill: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: font.text, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 18 },
  mono: { fontFamily: font.mono, fontSize: 14, lineHeight: 20 },
  chip: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 16 },
  /** A grey line under a head or beside a number. */
  note: { fontFamily: font.text, fontSize: 13.5, lineHeight: 18 },
  /** The address in its pill. */
  address: { fontFamily: font.mono, fontSize: 12.5, lineHeight: 16 },
  /** The freshness line at the foot of a page. */
  fine: { fontFamily: font.text, fontSize: 12.5, lineHeight: 17 },
  tab: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 14 },
} as const satisfies Record<string, TextStyle>

export type TypeVariant = keyof typeof type

/** Text follows the phone's font size up to double, so components never break. */
export const maxTextScale = 2

export const motion = { press: 120, change: 220, release: 260, page: 320, reveal: 260, count: 700 } as const
export const pressedScale = 0.96

export const shadow = {
  floating: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  field: {
    shadowColor: '#161512',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const

/** What a verdict looks like: the stage colour, its text colour, the sign and Barkley's pose and line. */
export const VERDICT = {
  high: {
    stage: color.high,
    ink: color.white,
    onDark: true,
    icon: 'high',
    pose: 'growl',
    label: 'High risk',
    voice: 'Grrr. This one smells like trouble.',
  },
  medium: {
    stage: color.midTint,
    ink: color.midInk,
    onDark: false,
    icon: 'mid',
    pose: 'skeptic',
    label: 'Medium risk',
    voice: 'Hmm. Something smells a bit funny.',
  },
  low: {
    stage: color.lowTint,
    ink: color.lowInk,
    onDark: false,
    icon: 'low',
    pose: 'wag',
    label: 'Low risk',
    voice: 'Woof. Nothing smells off.',
  },
} as const satisfies Record<
  RiskLevel,
  { stage: string; ink: string; onDark: boolean; icon: string; pose: BarkleyPose; label: string; voice: string }
>

export const UNKNOWN_VERDICT = {
  stage: color.unkTint,
  ink: color.unkInk,
  onDark: false,
  icon: 'unknown',
  pose: 'confused',
  label: 'No data',
  voice: 'Huh? I can’t pick up a scent.',
} as const
