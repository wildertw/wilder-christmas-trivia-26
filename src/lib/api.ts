import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { GameState, HostState } from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(
  path: string,
  opts: {
    method?: string
    body?: unknown
    hostToken?: string | null
    playerToken?: string | null
  } = {},
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  if (opts.hostToken) headers['x-host-token'] = opts.hostToken
  if (opts.playerToken) headers['x-player-token'] = opts.playerToken
  let res: Response
  try {
    res = await fetch(path, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(0, 'Connection lost. Retrying…')
  }
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`
    throw new ApiError(res.status, msg)
  }
  return data as T
}

// ---- token storage (per room, per device). Read only in effects/handlers. ----
const hostKey = (code: string) => `wcb:host:${code.toUpperCase()}`
const playerKey = (code: string) => `wcb:player:${code.toUpperCase()}`

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    /* private mode */
  }
}

export const tokens = {
  getHost: (code: string) => safeGet(hostKey(code)),
  setHost: (code: string, t: string | null) => safeSet(hostKey(code), t),
  getPlayer: (code: string) => safeGet(playerKey(code)),
  setPlayer: (code: string, t: string | null) => safeSet(playerKey(code), t),
}

/** Read `#key=value` from the URL hash, then strip the hash so the secret leaves the address bar. */
export function consumeHashParam(key: string): string | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const v = params.get(key)
  if (v) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  return v
}

/** Poll a room state endpoint. Keeps the last good state on transient errors. */
export function useRoomPoll<T extends GameState | HostState>(
  path: string | null,
  auth: { hostToken?: string | null; playerToken?: string | null },
  intervalMs = 1500,
) {
  const [state, setState] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [clockOffset, setClockOffset] = useState(0)
  const authRef = useRef(auth)
  useEffect(() => {
    authRef.current = auth
  })

  // Replies can arrive out of order. An older one must not undo a newer one (a vote that was
  // just locked in would look unlocked until the next poll).
  const asked = useRef(0)
  const shown = useRef(0)
  const refresh = useCallback(async () => {
    if (!path) return
    const turn = ++asked.current
    try {
      const t0 = Date.now()
      const s = await api<T>(path, authRef.current)
      const t1 = Date.now()
      if (turn < shown.current) return
      shown.current = turn
      setClockOffset(new Date(s.serverNow).getTime() - (t0 + t1) / 2)
      setState(s)
      setError(null)
    } catch (e) {
      if (turn < shown.current) return
      setError(e instanceof ApiError ? e : new ApiError(0, 'Connection problem'))
    }
  }, [path])

  useEffect(() => {
    if (!path) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => {
      await refresh()
      if (stopped) return
      const slow = typeof document !== 'undefined' && document.hidden
      timer = setTimeout(loop, slow ? intervalMs * 4 : intervalMs)
    }
    loop()
    const onVis = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [path, intervalMs, refresh])

  return { state, error, refresh, clockOffset }
}

/** Seconds left on the round timer, ticking locally between polls. */
export function useCountdown(
  endsAt: string | null | undefined,
  pausedRemainingMs: number | null | undefined,
  clockOffset: number,
) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  if (pausedRemainingMs != null)
    return { seconds: Math.ceil(pausedRemainingMs / 1000), paused: true }
  if (!endsAt) return { seconds: null, paused: false }
  const ms = new Date(endsAt).getTime() - (now + clockOffset)
  return { seconds: Math.max(0, Math.ceil(ms / 1000)), paused: false }
}

export function joinUrl(code: string) {
  if (typeof window === 'undefined') return `/play/${code}`
  return `${window.location.origin}/play/${code}`
}

const noSubscribe = () => () => {}

/** The site origin in the browser, '' during SSR (no hydration mismatch, no effect). */
export function useOrigin(): string {
  return useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  )
}

/** Full join URL in the browser; a relative path during SSR. */
export function useJoinUrl(code: string): string {
  return useSyncExternalStore(
    noSubscribe,
    () => joinUrl(code),
    () => `/play/${code}`,
  )
}
