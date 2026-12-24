import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { api, ApiError } from './api'
import type { PublicRound } from './types'

/** What a player has typed but not sent yet. */
export type Draft = { title: string; text: string }
type LateReply = { late: 'saved' | 'kept' | 'early' }

const RETRY_MS = 700
const TRIES = 6

/**
 * Sends whatever a player had typed when answers close: at the end of the timer, or as soon as
 * the phone learns that the host closed them early. The server takes it until the ballot is
 * locked, and never lets it replace an answer the player sent themselves.
 */
export function useLateAnswer(opts: {
  code: string
  token: string | null
  round: PublicRound | null
  clockOffset: number
  refresh: () => Promise<void>
}) {
  const latest = useRef(opts)
  useEffect(() => {
    latest.current = opts
  })
  const draft = useRef<(Draft & { round: number }) | null>(null)
  const number = opts.round?.number
  const phase = opts.round?.phase
  const endsAt = opts.round?.endsAt
  const paused = opts.round?.pausedRemainingMs != null
  const movie = !!opts.round?.poster

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const mine = () => {
      const d = draft.current
      if (!d || d.round !== number || !d.text.trim() || (movie && !d.title.trim())) return null
      return d
    }
    async function send(triesLeft: number) {
      const d = mine()
      if (stopped || !d || !triesLeft) return
      const { code, token, refresh } = latest.current
      try {
        const { late } = await api<LateReply>(`/api/room/${code}/submit`, {
          method: 'POST',
          body: { text: d.text, ...(movie && { title: d.title }), late: true },
          playerToken: token,
        })
        if (late !== 'early') {
          draft.current = null
          if (late === 'saved') {
            toast.success('Time’s up! We sent what you had typed.')
            await refresh()
          }
          return
        }
      } catch (e) {
        // Status 0 is a lost connection, which is worth another try.
        if (!(e instanceof ApiError) || e.status !== 0) {
          draft.current = null
          toast.error('Time ran out before your answer got through.')
          return
        }
      }
      if (!stopped) timer = setTimeout(() => void send(triesLeft - 1), RETRY_MS)
    }
    if (phase === 'review') void send(TRIES)
    else if (phase === 'bluff' && endsAt && !paused) {
      const left = new Date(endsAt).getTime() - (Date.now() + latest.current.clockOffset)
      timer = setTimeout(() => void send(TRIES), Math.max(0, left) + 100)
    }
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [number, phase, endsAt, paused, movie])

  /** Remember what is in the answer box; null once it has been sent. */
  return useCallback((d: Draft | null) => {
    const round = latest.current.round
    draft.current = d && round ? { ...d, round: round.number } : null
  }, [])
}
