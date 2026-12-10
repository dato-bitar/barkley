// Abuse protection for the public API: every unit roughly equals one CoinGecko call.

export interface RateLimitBindings {
  /** Per caller (IPv4 address or IPv6 /64 network). */
  RATE_LIMITER?: RateLimit
  /** Shared by everyone: keeps the whole service below the CoinGecko plan's per-minute quota. */
  GLOBAL_LIMITER?: RateLimit
}

const GLOBAL_KEY = 'coingecko'

/** Expands "2001:db8::1" to its 8 hextets; returns null for anything that is not a plain IPv6 address. */
function ipv6Hextets(ip: string): string[] | null {
  if (!ip.includes(':') || ip.includes('.')) return null
  const [head = '', tail = ''] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = ip.includes('::') ? (tail ? tail.split(':') : []) : []
  const missing = 8 - left.length - right.length
  if (missing < 0 || (!ip.includes('::') && left.length !== 8)) return null
  const all = [...left, ...Array<string>(ip.includes('::') ? missing : 0).fill('0'), ...right]
  return all.every((h) => /^[0-9a-f]{1,4}$/i.test(h)) ? all.map((h) => h.toLowerCase().padStart(4, '0')) : null
}

/**
 * The key a caller is rate-limited by. IPv6 users usually own a whole /64 and can rotate addresses freely inside it,
 * so all of a /64 shares one bucket. IPv4 addresses are used as they are.
 */
export function callerKey(ip: string | null): string {
  if (!ip) return 'unknown'
  const hextets = ipv6Hextets(ip)
  return hextets ? `${hextets.slice(0, 4).join(':')}::/64` : ip
}

export type Consume = (units: number) => Promise<boolean>

export interface Budget {
  /** Every request, valid or not: protects the server from one noisy caller. */
  caller: Consume
  /** Only validated requests that will call CoinGecko: protects the shared quota without letting junk lock others out. */
  shared: Consume
}

async function take(limiter: RateLimit | undefined, key: string, units: number): Promise<boolean> {
  if (!limiter) return true
  for (let i = 0; i < units; i++) {
    if (!(await limiter.limit({ key })).success) return false
  }
  return true
}

export function createBudget(env: RateLimitBindings, ip: string | null): Budget {
  const key = callerKey(ip)
  return {
    caller: (units) => take(env.RATE_LIMITER, key, units),
    shared: (units) => take(env.GLOBAL_LIMITER, GLOBAL_KEY, units),
  }
}

/**
 * Reads a JSON body but stops as soon as it grows beyond `maxBytes`, whatever Content-Length claims
 * (it may be missing, wrong or chunked). Returns null for oversized or invalid bodies; `onTooBig` tells the two apart.
 */
export async function readJsonCapped(
  request: Request | Response,
  maxBytes: number,
  onTooBig?: () => void,
): Promise<unknown> {
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) {
    onTooBig?.()
    return null
  }
  if (!request.body) return null
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        onTooBig?.()
        return null
      }
      chunks.push(value)
    }
  } catch {
    // The client disconnected mid-upload: treat it like any other unreadable body (400, not a crash).
    return null
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}
