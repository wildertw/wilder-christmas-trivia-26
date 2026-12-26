import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { buildRevealShow, revealShowLengthMs, useRevealShow } from './reveal-show'
import type { PublicRound } from './types'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('stays on the results board when a poll nudges the clock back', () => {
  const start = Date.now()
  const options = [
    { id: 'a', isTruth: false, voterTags: [{ id: 'p' }] },
    { id: 'b', isTruth: true, voterTags: [] },
  ]
  const round = {
    phase: 'reveal',
    reveal: { startedAt: new Date(start).toISOString(), options },
  } as unknown as PublicRound
  const length = revealShowLengthMs(
    buildRevealShow(options.map((o) => ({ ...o, voterCount: o.voterTags.length }))),
  )
  const { result, rerender } = renderHook(({ offset }) => useRevealShow(round, offset), {
    initialProps: { offset: 0 },
  })
  expect(result.current?.done).toBe(false)
  act(() => void vi.advanceTimersByTime(length + 250))
  expect(result.current?.done).toBe(true)
  rerender({ offset: -400 })
  expect(result.current?.done).toBe(true)
  // The next round's reveal still plays from the start.
  const next = { ...round, reveal: { ...round.reveal!, startedAt: new Date().toISOString() } }
  const again = renderHook(() => useRevealShow(next, 0))
  expect(again.result.current?.done).toBe(false)
})
