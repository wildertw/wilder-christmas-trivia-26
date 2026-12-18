import { useEffect, useRef } from 'react'
import type { GameState } from '@/lib/types'

// Anti-cheat: leaving the game page (another app, another tab, a search) while answers or
// votes are open signs the player out. A short grace covers a quick glance at a notification.
export const LEAVE_GRACE_MS = 3000
export const awayKey = (code: string) => `balderdash:away:${code}`
export const signedOutKey = (code: string) => `balderdash:signed-out:${code}`

export function readSession(key: string) {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}
export function writeSession(key: string, value: string | null) {
  try {
    if (value == null) window.sessionStorage.removeItem(key)
    else window.sessionStorage.setItem(key, value)
  } catch {
    /* private mode: the guard still works for tab switches, just not across a reload */
  }
}

/** True while this phone's player has an open answer or vote they could look up. */
export function isGuarded(state: GameState | null, token: string | null, hostHere: boolean) {
  const round = state?.round
  const me = state?.me
  if (!token || !me || !round || hostHere || state.room.status !== 'playing') return false
  if (round.pausedRemainingMs != null) return false
  if (round.phase === 'bluff') return true
  return round.phase === 'vote' && me.canVote && !me.isCorrect && !me.votedOptionId
}

export function useLeaveGuard(guarded: boolean, code: string, onLeft: () => void) {
  const guardedRef = useRef(guarded)
  const onLeftRef = useRef(onLeft)
  useEffect(() => {
    guardedRef.current = guarded
    onLeftRef.current = onLeft
  })
  useEffect(() => {
    function check() {
      const at = Number(readSession(awayKey(code)))
      writeSession(awayKey(code), null)
      if (at && Date.now() - at >= LEAVE_GRACE_MS) onLeftRef.current()
    }
    function onVisibility() {
      if (document.visibilityState === 'hidden') {
        if (guardedRef.current) writeSession(awayKey(code), String(Date.now()))
      } else {
        check()
      }
    }
    // A reload or a closed-and-reopened tab lands here with the time they left still saved.
    check()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [code])
}
