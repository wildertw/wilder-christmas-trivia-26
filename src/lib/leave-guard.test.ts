import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameState } from '@/lib/types'
import { LEAVE_GRACE_MS, awayKey, isGuarded, useLeaveGuard } from './leave-guard'

function state(
  round: Partial<NonNullable<GameState['round']>>,
  me: Partial<NonNullable<GameState['me']>> = {},
) {
  return {
    room: { status: 'playing' },
    round: { phase: 'bluff', pausedRemainingMs: null, number: 1, ...round },
    me: { canVote: true, isCorrect: false, votedOptionId: null, ...me },
  } as unknown as GameState
}

describe('isGuarded', () => {
  it('guards while answers are open', () => {
    expect(isGuarded(state({ phase: 'bluff' }), 't', false)).toBe(true)
  })
  it('guards an open vote until the player has voted', () => {
    expect(isGuarded(state({ phase: 'vote' }), 't', false)).toBe(true)
    expect(isGuarded(state({ phase: 'vote' }, { votedOptionId: 'x' }), 't', false)).toBe(false)
    expect(isGuarded(state({ phase: 'vote' }, { isCorrect: true }), 't', false)).toBe(false)
  })
  it('does not guard between timed phases, while paused, or on the host’s phone', () => {
    for (const phase of ['review', 'read', 'reveal'] as const) {
      expect(isGuarded(state({ phase }), 't', false)).toBe(false)
    }
    expect(isGuarded(state({ phase: 'bluff', pausedRemainingMs: 5000 }), 't', false)).toBe(false)
    expect(isGuarded(state({ phase: 'bluff' }), 't', true)).toBe(false)
    expect(isGuarded(state({ phase: 'bluff' }), null, false)).toBe(false)
  })
})

describe('useLeaveGuard', () => {
  let visibility: DocumentVisibilityState = 'visible'
  beforeEach(() => {
    vi.useFakeTimers()
    window.sessionStorage.clear()
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  function leaveFor(ms: number) {
    visibility = 'hidden'
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    vi.advanceTimersByTime(ms)
    visibility = 'visible'
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }

  it('signs out after leaving for longer than the grace period', () => {
    const onLeft = vi.fn()
    renderHook(() => useLeaveGuard(true, 'ABCD', onLeft))
    leaveFor(LEAVE_GRACE_MS + 500)
    expect(onLeft).toHaveBeenCalledTimes(1)
  })
  it('allows a quick glance away', () => {
    const onLeft = vi.fn()
    renderHook(() => useLeaveGuard(true, 'ABCD', onLeft))
    leaveFor(1000)
    expect(onLeft).not.toHaveBeenCalled()
  })
  it('ignores leaving when nothing is open', () => {
    const onLeft = vi.fn()
    renderHook(() => useLeaveGuard(false, 'ABCD', onLeft))
    leaveFor(60_000)
    expect(onLeft).not.toHaveBeenCalled()
  })
  it('catches a reload that happened while away', () => {
    window.sessionStorage.setItem(awayKey('ABCD'), String(Date.now() - 10_000))
    const onLeft = vi.fn()
    renderHook(() => useLeaveGuard(false, 'ABCD', onLeft))
    expect(onLeft).toHaveBeenCalledTimes(1)
  })
})
