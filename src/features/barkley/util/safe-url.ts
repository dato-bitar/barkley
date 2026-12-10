// Links in a report come from the token's own metadata, which whoever minted the token wrote.
// Nothing from there reaches the phone unless it is a plain https link.

/**
 * The url again when it parses as an `https:` URL, null for everything else:
 * `javascript:`, `http:`, app schemes like `barkley://`, or text that is no URL at all.
 */
export function safeHttpsUrl(u: string | null): string | null {
  if (!u) return null
  try {
    return new URL(u).protocol === 'https:' ? u : null
  } catch {
    return null
  }
}

/** Where a link goes, for the line under its name. Null when there is no host to show. */
export function urlHostname(u: string): string | null {
  try {
    const host = new URL(u).hostname
    return host.length > 0 ? host : null
  } catch {
    return null
  }
}
