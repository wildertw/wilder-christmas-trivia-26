import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newRoomCode(length = 5): string {
  let out = ''
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return out
}

export function newToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Opaque, unguessable ballot option id. */
export function newOpaqueId(): string {
  return randomBytes(9).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function tokenMatches(token: string | null | undefined, hash: string): boolean {
  if (!token) return false
  const a = Buffer.from(hashToken(token), 'hex')
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Unbiased cryptographic integer in [0, maxExclusive). node:crypto's randomInt uses
 * rejection sampling, so there is no modulo or float-rounding bias.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1) {
    throw new RangeError('cryptoRandomInt needs a positive integer bound')
  }
  return maxExclusive === 1 ? 0 : randomInt(maxExclusive)
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function normalizeCode(code: string): string {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (c.length < 4 || c.length > 8) throw new HttpError(404, 'Room not found')
  return c
}

export async function readJson(request: Request, maxBytes = 64_000): Promise<unknown> {
  const len = Number(request.headers.get('content-length') ?? 0)
  if (len > maxBytes) throw new HttpError(413, 'Request too large')
  try {
    return await request.json()
  } catch {
    throw new HttpError(400, 'Invalid JSON')
  }
}

const NO_STORE = { 'cache-control': 'no-store' }

/** Wrap a handler so thrown HttpErrors become JSON responses and nothing internal leaks. */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const data = await fn()
    return Response.json(data ?? { ok: true }, { headers: NO_STORE })
  } catch (err) {
    if (err instanceof HttpError) {
      return Response.json({ error: err.message }, { status: err.status, headers: NO_STORE })
    }
    console.error('Unhandled API error', err)
    return Response.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500, headers: NO_STORE },
    )
  }
}
