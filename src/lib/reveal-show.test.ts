import { describe, expect, it } from 'vitest'
import {
  REVEAL_TIMING,
  buildRevealShow,
  headerDuringShow,
  revealPositionAt,
  revealShowLengthMs,
  revealStepLabel,
  scoresBeforeRound,
  type RevealShowOption,
} from './reveal-show'
import type { PublicRound } from './types'

const opt = (id: string, voterCount: number, isTruth = false): RevealShowOption => ({
  id,
  voterCount,
  isTruth,
})

describe('buildRevealShow', () => {
  it('shows unpicked bluffs together, then picked bluffs from fewest to most votes, truth last', () => {
    const steps = buildRevealShow([
      opt('a', 2),
      opt('b', 0),
      opt('t', 1, true),
      opt('c', 1),
      opt('d', 0),
      opt('e', 1),
    ])
    expect(steps.map((s) => s.kind)).toEqual([
      'intro',
      'unpicked',
      'bluff',
      'bluff',
      'bluff',
      'truth',
      'board',
    ])
    expect(steps[1]).toMatchObject({ optionIds: ['b', 'd'] })
    // c and e tie at 1 vote: ballot order is kept. a (2 votes) fooled the most, so it goes last.
    expect(steps.filter((s) => s.kind === 'bluff').map((s) => s.optionId)).toEqual(['c', 'e', 'a'])
    expect(steps[5]).toMatchObject({ kind: 'truth', optionId: 't' })
  })

  it('skips the "nobody picked" step when every bluff fooled someone', () => {
    const steps = buildRevealShow([opt('a', 1), opt('t', 0, true)])
    expect(steps.map((s) => s.kind)).toEqual(['intro', 'bluff', 'truth', 'board'])
  })

  it('goes straight from the intro to the truth when there are no bluffs', () => {
    const steps = buildRevealShow([opt('t', 3, true)])
    expect(steps.map((s) => s.kind)).toEqual(['intro', 'truth', 'board'])
  })

  it('speeds up bluffs for a big party so the show stays short', () => {
    const many = Array.from({ length: 8 }, (_, i) => opt(`b${i}`, 1))
    const steps = buildRevealShow([...many, opt('t', 0, true)])
    const bluffs = steps.filter((s) => s.kind === 'bluff')
    expect(bluffs).toHaveLength(8)
    expect(bluffs.every((s) => s.durationMs === REVEAL_TIMING.bluffManyMs)).toBe(true)
    expect(revealShowLengthMs(steps)).toBeLessThan(60_000)
  })
})

describe('revealPositionAt', () => {
  const steps = buildRevealShow([opt('a', 1), opt('b', 0), opt('t', 1, true)])
  const { introMs, unpickedMs, bluffMs, truthMs } = REVEAL_TIMING
  const total = introMs + unpickedMs + bluffMs + truthMs

  it('starts on the intro (also when the device clock is a little behind)', () => {
    expect(revealPositionAt(steps, -500)).toMatchObject({ index: 0, done: false })
    expect(revealPositionAt(steps, 0)).toMatchObject({ index: 0, stepLeftMs: introMs })
  })

  it('moves through each step on time', () => {
    expect(revealPositionAt(steps, introMs).step.kind).toBe('unpicked')
    expect(revealPositionAt(steps, introMs + unpickedMs).step.kind).toBe('bluff')
    expect(revealPositionAt(steps, introMs + unpickedMs + bluffMs).step.kind).toBe('truth')
    expect(revealPositionAt(steps, introMs + 1000).totalLeftMs).toBe(total - introMs - 1000)
  })

  it('ends on the board and stays there', () => {
    expect(revealPositionAt(steps, total)).toMatchObject({
      done: true,
      totalLeftMs: 0,
      stepLeftMs: null,
    })
    expect(revealPositionAt(steps, total * 10).step.kind).toBe('board')
    // A screen that joins long after the reveal (or has no start time) goes straight to the board.
    expect(revealPositionAt(steps, Infinity).done).toBe(true)
  })
})

describe('revealStepLabel', () => {
  it('numbers the bluffs for phones and the host', () => {
    const steps = buildRevealShow([opt('a', 1), opt('c', 2), opt('t', 0, true)])
    expect(steps.map((_, i) => revealStepLabel(steps, i))).toEqual([
      'Who got fooled?',
      'Bluff 1 of 2',
      'Bluff 2 of 2',
      'The truth',
      'Results',
    ])
  })
})

describe('scoresBeforeRound', () => {
  it('takes this round’s points off so the leaderboard doesn’t spoil the reveal', () => {
    const players = [
      { id: 'p1', score: 10 },
      { id: 'p2', score: 4 },
    ]
    const before = scoresBeforeRound(players, [
      { playerId: 'p1', points: 3 },
      { playerId: 'p1', points: 2 },
      { playerId: 'gone', points: 6 },
    ])
    expect(before).toEqual([
      { id: 'p1', score: 5 },
      { id: 'p2', score: 4 },
    ])
    expect(players[0].score).toBe(10)
  })
})

describe('headerDuringShow', () => {
  const movie = {
    prompt: 'The Real Title (1966)',
    question: '',
    poster: '/posters/original.jpg',
  } as PublicRound

  it('hides the real title and poster of a movie round until the show is over', () => {
    const during = headerDuringShow(movie, true)
    expect(JSON.stringify(during)).not.toMatch(/Real Title|original/)
    expect(headerDuringShow(movie, false)).toBe(movie)
  })

  it('leaves other rounds alone', () => {
    const word = { prompt: 'Mari Lwyd', question: 'What is it?' } as PublicRound
    expect(headerDuringShow(word, true)).toBe(word)
  })
})
