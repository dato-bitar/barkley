import { describe, expect, it, vi } from 'vitest'

import { callerKey, createBudget, readJsonCapped } from '../src/limits'

function limiter(allow: (key: string) => boolean) {
  return { limit: vi.fn(async ({ key }: { key: string }) => ({ success: allow(key) })) } as unknown as RateLimit & {
    limit: ReturnType<typeof vi.fn>
  }
}

describe('callerKey (security audit #1)', () => {
  it('keeps IPv4 addresses as they are', () => {
    expect(callerKey('203.0.113.7')).toBe('203.0.113.7')
  })

  it('groups every IPv6 address of one /64 into one bucket', () => {
    const a = callerKey('2001:db8:85a3:1:aaaa:bbbb:cccc:1')
    const b = callerKey('2001:db8:85a3:1::42')
    expect(a).toBe('2001:0db8:85a3:0001::/64')
    expect(b).toBe(a)
    expect(callerKey('2001:db8:85a3:2::1')).not.toBe(a)
  })

  it('handles compressed forms and missing headers', () => {
    expect(callerKey('::1')).toBe('0000:0000:0000:0000::/64')
    expect(callerKey(null)).toBe('unknown')
  })
})

describe('createBudget', () => {
  it('charges the caller bucket and the shared bucket separately', async () => {
    const perCaller = limiter(() => true)
    const global = limiter(() => true)
    const budget = createBudget({ RATE_LIMITER: perCaller, GLOBAL_LIMITER: global }, '203.0.113.7')
    expect(await budget.caller(2)).toBe(true)
    expect(await budget.shared(3)).toBe(true)
    expect(perCaller.limit).toHaveBeenCalledTimes(2)
    expect(global.limit).toHaveBeenCalledTimes(3)
    expect(global.limit.mock.calls[0]?.[0]).toEqual({ key: 'coingecko' })
    expect(perCaller.limit.mock.calls[0]?.[0]).toEqual({ key: '203.0.113.7' })
  })

  it('refuses when a bucket is exhausted and stops at the first refusal', async () => {
    const global = limiter(() => false)
    const budget = createBudget({ RATE_LIMITER: limiter(() => true), GLOBAL_LIMITER: global }, '198.51.100.1')
    expect(await budget.shared(5)).toBe(false)
    expect(global.limit).toHaveBeenCalledTimes(1)
  })

  it('allows everything when no bindings exist (local tests)', async () => {
    const budget = createBudget({}, null)
    expect(await budget.caller(50)).toBe(true)
    expect(await budget.shared(50)).toBe(true)
  })
})

describe('readJsonCapped (security audit #2)', () => {
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    new Request('https://barkley.test/v1/tokens', { method: 'POST', body, headers })

  it('parses a normal body', async () => {
    expect(await readJsonCapped(post('{"mints":[]}'), 100)).toEqual({ mints: [] })
  })

  it('stops reading a stream without Content-Length once it passes the limit', async () => {
    let pulled = 0
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1
        controller.enqueue(new TextEncoder().encode('x'.repeat(1_000)))
        if (pulled > 10_000) controller.close()
      },
    })
    const request = new Request('https://barkley.test/v1/tokens', {
      method: 'POST',
      body: endless,
      duplex: 'half',
    } as RequestInit)
    expect(await readJsonCapped(request, 4_096)).toBeNull()
    expect(pulled).toBeLessThan(20)
  })

  it('ignores a lying or non-numeric Content-Length and still enforces the real size', async () => {
    expect(await readJsonCapped(post('x'.repeat(5_000), { 'content-length': 'abc' }), 4_096)).toBeNull()
  })

  it('rejects a declared oversize body without reading it, and invalid JSON', async () => {
    expect(await readJsonCapped(post('{}', { 'content-length': '999999' }), 4_096)).toBeNull()
    expect(await readJsonCapped(post('{not json'), 4_096)).toBeNull()
  })

  it('returns null instead of crashing when the client disconnects mid-upload (final review)', async () => {
    const broken = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('client went away'))
      },
    })
    const request = new Request('https://barkley.test/v1/tokens', {
      method: 'POST',
      body: broken,
      duplex: 'half',
    } as RequestInit)
    expect(await readJsonCapped(request, 4_096)).toBeNull()
  })
})
