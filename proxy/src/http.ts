export interface ApiSuccess<T> {
  success: true
  data: T
}

export interface ApiFailure {
  success: false
  error: string
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'cache-control': 'no-store',
}

export function ok<T>(data: T): Response {
  return new Response(JSON.stringify({ success: true, data } satisfies ApiSuccess<T>), {
    status: 200,
    headers: HEADERS,
  })
}

export function fail(status: number, error: string): Response {
  return new Response(JSON.stringify({ success: false, error } satisfies ApiFailure), { status, headers: HEADERS })
}

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isSolanaAddress(value: unknown): value is string {
  return typeof value === 'string' && SOLANA_ADDRESS.test(value)
}

/** Runs `fn` over `items` with at most `limit` promises in flight, preserving order. */
export async function mapWithLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}
