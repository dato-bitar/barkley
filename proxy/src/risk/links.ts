import type { TokenInfoAttributes, TokenLinks } from './types'

// Token metadata is written by the token creator — i.e. possibly by a scammer. Only plain https links survive,
// and social links must point to the real social network, never to a look-alike phishing domain.
const TWITTER_HOSTS = new Set(['x.com', 'twitter.com'])
const TELEGRAM_HOSTS = new Set(['t.me', 'telegram.me'])
const DISCORD_HOSTS = new Set(['discord.gg', 'discord.com'])
const TWITTER_HANDLE = /^[A-Za-z0-9_]{1,15}$/
const TELEGRAM_HANDLE = /^[A-Za-z0-9_]{4,32}$/

// Backslashes, whitespace and control characters are read differently by different URL parsers
// ("https://x.com\@evil.com" is x.com for WHATWG, evil.com for others), so such links are dropped entirely.
const AMBIGUOUS = /[\s\\\p{Cc}]/u

function httpsUrl(value: string | null | undefined, allowedHosts?: ReadonlySet<string>): string | null {
  const trimmed = value?.trim()
  if (!trimmed || AMBIGUOUS.test(trimmed)) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (allowedHosts && !allowedHosts.has(host)) return null
    // The normalised form, never the raw input: what we checked is exactly what the app opens.
    return url.href
  } catch {
    return null
  }
}

function socialUrl(
  value: string | null | undefined,
  base: string,
  handlePattern: RegExp,
  hosts: ReadonlySet<string>,
): string | null {
  const trimmed = value?.trim().replace(/^@/, '')
  if (!trimmed) return null
  if (handlePattern.test(trimmed)) return `${base}${trimmed}`
  return httpsUrl(trimmed, hosts)
}

export function buildLinks(info: TokenInfoAttributes): TokenLinks {
  return {
    website: httpsUrl(info.websites?.[0]),
    twitter: socialUrl(info.twitter_handle, 'https://x.com/', TWITTER_HANDLE, TWITTER_HOSTS),
    telegram: socialUrl(info.telegram_handle, 'https://t.me/', TELEGRAM_HANDLE, TELEGRAM_HOSTS),
    discord: httpsUrl(info.discord_url, DISCORD_HOSTS),
  }
}
