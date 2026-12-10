// Gaps are measured by what you SEE (DESIGN-PRINCIPLES 9): 32 between two blocks, 12 inside one.
// A line of text leaves empty room above its capitals and below its baseline, so a block that begins or
// ends with text has to give that room back, or the gap looks bigger than it is.
import { type as typeScale } from '@/features/ui/theme'
import type { TypeVariant } from '@/features/ui/theme'

/** Read off the font files (units per em 1000): ascender, cap height, descender. */
const GABARITO = { ascent: 0.94, cap: 0.681, descent: 0.26 }
const MONO = { ascent: 0.984, cap: 0.668, descent: 0.316 }

function fontOf(fontFamily: string): { ascent: number; cap: number; descent: number } {
  return fontFamily.startsWith('Atkinson') ? MONO : GABARITO
}

export interface InkInset {
  /** Empty room between the top of the line box and the top of the capitals. */
  above: number
  /** Empty room between the baseline and the bottom of the line box. */
  below: number
}

/** The empty room one type step leaves inside its line box. */
export function inkInset(variant: TypeVariant): InkInset {
  const step = typeScale[variant]
  const font = fontOf(step.fontFamily)
  // React Native and the browser both split the leading evenly above and below the font's own box.
  const leading = (step.lineHeight - (font.ascent + font.descent) * step.fontSize) / 2
  return {
    above: Math.round(leading + (font.ascent - font.cap) * step.fontSize),
    below: Math.round(leading + font.descent * step.fontSize),
  }
}

/**
 * The margin that makes `gap` the gap you see: `over` is the empty room under the thing above,
 * `under` the empty room over the thing below. Both are 0 for a card, a pill or a picture.
 */
export function visibleGap(gap: number, over = 0, under = 0): number {
  return Math.round(gap - over - under)
}

/** The empty room a centred line of text leaves inside a box of its own, e.g. a text button. */
export function boxedTextInset(variant: TypeVariant, boxHeight: number): InkInset {
  const step = typeScale[variant]
  const edge = (boxHeight - step.lineHeight) / 2
  const inset = inkInset(variant)
  return { above: Math.round(edge + inset.above), below: Math.round(edge + inset.below) }
}
