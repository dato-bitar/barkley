// Token metadata (names, symbols, images, labels) is written by token creators — i.e. possibly by scammers.
// Everything that reaches the app or a notification goes through these filters first.

export const MAX_NAME = 64
export const MAX_SYMBOL = 16
export const MAX_LABEL = 40

// Control characters (Cc), format characters such as zero-width joiners and bidi overrides (Cf), and line/paragraph
// separators (Zl, Zp). Bidi overrides (U+202A-202E, U+2066-2069) are Cf and can make "ABC" render as "CBA".
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu

/** Strips invisible and direction-changing characters, collapses whitespace and caps the length. */
export function cleanText(value: string | null | undefined, max: number): string | null {
  if (typeof value !== 'string') return null
  const cleaned = value.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim()
  if (!cleaned) return null
  // Count and cut by code points, so an emoji is never split in half.
  const chars = Array.from(cleaned)
  return chars.length <= max
    ? cleaned
    : `${chars
        .slice(0, max - 1)
        .join('')
        .trimEnd()}…`
}

// Images are loaded by the app; a creator-controlled host would learn every viewer's IP address.
const IMAGE_HOSTS = new Set(['coin-images.coingecko.com', 'assets.coingecko.com', 'assets.geckoterminal.com'])

/** Only https images hosted by CoinGecko/GeckoTerminal; GeckoTerminal's "missing" placeholders count as no image. */
export function safeImageUrl(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || /[\s\\]/.test(value)) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || !IMAGE_HOSTS.has(url.hostname)) return null
    if (url.pathname.includes('missing')) return null
    return url.href
  } catch {
    return null
  }
}
