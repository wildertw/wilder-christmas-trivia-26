import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PublicRound } from './types'
import { useLateAnswer } from './late-answer'
import { useRoomPoll } from './api'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const sent = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => String(url).endsWith('/submit'))
    .map(([, init]) => JSON.parse(String(init!.body)))
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => reply({ late: 'saved' })),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useLateAnswer', () => {
  const round = (over: Partial<PublicRound> = {}) =>
    ({
      number: 1,
      phase: 'bluff',
      endsAt: new Date(Date.now() + 5000).toISOString(),
      pausedRemainingMs: null,
      ...over,
    }) as PublicRound
  const start = (first = round()) => {
    const refresh = vi.fn(async () => {})
    const hook = renderHook(
      ({ r }) => useLateAnswer({ code: 'ABCDE', token: 't', round: r, clockOffset: 0, refresh }),
      { initialProps: { r: first } },
    )
    return {
      ...hook,
      refresh,
      type: (text: string, title = '') => hook.result.current({ title, text }),
    }
  }

  it('sends what was typed when the timer runs out, and only then', async () => {
    const { type, refresh } = start()
    type('A half-finished blu')
    await wait(4900)
    expect(sent()).toEqual([])
    await wait(300)
    expect(sent()).toEqual([{ text: 'A half-finished blu', late: true }])
    expect(refresh).toHaveBeenCalled()
    await wait(10000)
    expect(sent()).toHaveLength(1)
  })
  it('sends it at once when the host closes answers early', async () => {
    const { type, rerender } = start()
    type('Nearly done')
    rerender({ r: round({ phase: 'review', endsAt: null }) })
    await wait(0)
    expect(sent()).toHaveLength(1)
  })
  it('sends nothing for an empty box or an answer already sent', async () => {
    const { type, result } = start()
    type('   ')
    await wait(6000)
    type('Something')
    result.current(null)
    await wait(6000)
    expect(sent()).toEqual([])
  })
  it('waits for a paused timer, and for time the host adds', async () => {
    const first = round()
    const { type, rerender } = start(first)
    type('Thinking')
    rerender({ r: { ...first, pausedRemainingMs: 3000 } })
    await wait(8000)
    expect(sent()).toEqual([])
    rerender({ r: round({ endsAt: new Date(Date.now() + 4000).toISOString() }) })
    await wait(3900)
    expect(sent()).toEqual([])
    await wait(400)
    expect(sent()).toHaveLength(1)
  })
  it('never carries a draft into the next round', async () => {
    const { type, rerender } = start()
    type('Round one words')
    rerender({ r: round({ number: 2, endsAt: new Date(Date.now() + 1000).toISOString() }) })
    await wait(3000)
    expect(sent()).toEqual([])
  })
  it('tries again after a lost connection', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'))
    const { type } = start()
    type('Still here')
    await wait(7000)
    expect(sent()).toHaveLength(2)
  })
  it('needs both parts of a movie answer', async () => {
    const { type } = start(round({ poster: { clue: 'x' } as never }))
    type('Only a storyline')
    await wait(6000)
    expect(sent()).toEqual([])
    type('A storyline', 'A title')
  })
})

describe('useRoomPoll', () => {
  it('never lets an older reply undo a newer one', async () => {
    const waiting: ((r: Response) => void)[] = []
    vi.mocked(fetch).mockImplementation(() => new Promise((r) => waiting.push(r)))
    const state = (vote: string | null) =>
      reply({ serverNow: new Date().toISOString(), me: { votedOptionId: vote } })
    const { result } = renderHook(() => useRoomPoll('/api/room/ABCDE/state', {}))
    act(() => void result.current.refresh())
    await act(async () => waiting[1](state('mine')))
    await act(async () => waiting[0](state(null)))
    expect((result.current.state as never as { me: unknown }).me).toEqual({ votedOptionId: 'mine' })
  })
})
