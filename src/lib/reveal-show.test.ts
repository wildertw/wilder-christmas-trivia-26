import { describe, expect, it } from 'vitest'
import {
  REVEAL_BEATS,
  REVEAL_TIMING,
  buildRevealShow,
  revealPositionAt,
  revealShowLengthMs,
  revealStepLabel,
  scoresBeforeRound,
  truthIsOut,
  verdictFor,
  type RevealShowOption,
} from './reveal-show'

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
  it('numbers the answers without saying which one is the truth', () => {
    const steps = buildRevealShow([opt('a', 1), opt('c', 2), opt('t', 0, true)])
    expect(steps.map((_, i) => revealStepLabel(steps, i))).toEqual([
      'Who got fooled?',
      'Answer 1 of 3',
      'Answer 2 of 3',
      'Answer 3 of 3',
      'Results',
    ])
  })
})

describe('truthIsOut', () => {
  const steps = buildRevealShow([opt('a', 1), opt('t', 1, true)])
  const { introMs, bluffMs } = REVEAL_TIMING
  const truthAt = introMs + bluffMs
  const out = (ms: number) => truthIsOut(revealPositionAt(steps, ms))

  it('keeps phones quiet until the TV has turned the truth card over', () => {
    expect(REVEAL_BEATS.phoneMs).toBeGreaterThanOrEqual(REVEAL_BEATS.verdictMs + 700)
    for (const ms of [0, introMs, truthAt - 1, truthAt, truthAt + REVEAL_BEATS.phoneMs - 1])
      expect(out(ms)).toBe(false)
  })
  it('then stays out, on the board too', () => {
    expect(out(truthAt + REVEAL_BEATS.phoneMs)).toBe(true)
    expect(out(revealShowLengthMs(steps))).toBe(true)
    expect(out(Infinity)).toBe(true)
  })
  it('every beat fits inside the shortest step', () => {
    expect(REVEAL_BEATS.authorsMs + 200 + 600 + 320).toBeLessThan(REVEAL_TIMING.bluffManyMs - 800)
  })
})

describe('verdictFor', () => {
  const tag = (id: string) => ({ id, name: id, profile: null })
  const option = (authors: string[], voters: string[], isTruth = false) => ({
    id: authors.join() || 'truth',
    text: '',
    isTruth,
    authors,
    voters,
    authorTags: authors.map(tag),
    voterTags: voters.map(tag),
  })
  const reveal = {
    correctTags: [tag('Knew')],
    options: [
      option(['Mom'], ['Dad', 'Sue']),
      option(['Dad', 'Ben'], ['Jimmy']),
      option([], ['Mom', 'Trey'], true),
      option([], ['Lost']),
    ],
    awards: [{ playerId: 'Mom', name: 'Mom', profile: null, points: 4, reasons: [] }],
  }
  const says = (id: string) => {
    const v = verdictFor(reveal, id)
    return `${v.title} ${v.detail}`
  }
  it('tells each player how their round went', () => {
    expect(says('Mom')).toBe('You spotted it! And your bluff fooled 2!')
    expect(says('Trey')).toBe('You spotted it! Nothing gets past you.')
    expect(says('Knew')).toBe('You knew it! Nothing gets past you.')
    expect(says('Dad')).toBe('You fooled 1! But Mom got you too.')
    expect(says('Ben')).toBe('You fooled 1! Sneaky.')
    expect(says('Jimmy')).toBe('They got you! Dad & Ben got you with that one.')
    expect(says('Lost')).toBe('They got you! Someone got you with that one.')
    expect(says('Asleep')).toBe('No luck this time Bluff harder next round!')
  })
  it('adds up the points', () => {
    expect(verdictFor(reveal, 'Mom').points).toBe(4)
    expect(verdictFor(reveal, 'Jimmy').points).toBe(0)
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
