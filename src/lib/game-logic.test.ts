import { randomInt } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  HOST_STEPS,
  PHASES,
  ballotLetter,
  ballotVisible,
  hostStepFor,
  phaseAfterTimeout,
  buildBallotDrafts,
  categoryForRound,
  computeRoundScores,
  multiplierForRound,
  normalizeAnswer,
  pickNextQuestion,
  podium,
  rankPlayers,
  shuffle,
} from './game-logic'

describe('normalizeAnswer', () => {
  it('ignores case, accents, punctuation and articles', () => {
    expect(normalizeAnswer('The Jólabókaflóð!')).toBe(normalizeAnswer('jolabokaflod'))
    expect(normalizeAnswer('  A   Pooping   figurine ')).toBe('pooping figurine')
  })
})

describe('rounds', () => {
  it('cycles the categories and doubles the final', () => {
    expect(categoryForRound(1)).toBe('Weird Words')
    expect(categoryForRound(5)).toBe('Ridiculous History')
    expect(categoryForRound(6)).toBe('Christmas Oddities')
    expect(categoryForRound(7)).toBe('Mystery Movie Posters')
    expect(categoryForRound(8)).toBe('Weird Words')
    expect(multiplierForRound(15, 15)).toBe(2)
    expect(multiplierForRound(14, 15)).toBe(1)
  })
  it('picks unused questions in the scheduled category, falling back when empty', () => {
    const bank = [
      { id: 'a', category: 'Weird Words', sortOrder: 0 },
      { id: 'b', category: 'Peculiar People', sortOrder: 1 },
    ]
    expect(pickNextQuestion(bank, new Set(), 2)?.id).toBe('b')
    expect(pickNextQuestion(bank, new Set(['b']), 2)?.id).toBe('a')
    expect(pickNextQuestion(bank, new Set(['a', 'b']), 3)).toBeNull()
  })
})

describe('ballot', () => {
  it('excludes correct submissions and merges identical bluffs', () => {
    const drafts = buildBallotDrafts('Real', [
      { playerId: 'p1', text: 'Real', normalized: 'real', isCorrect: true },
      { playerId: 'p2', text: 'Fake!', normalized: 'fake', isCorrect: false },
      { playerId: 'p3', text: 'fake', normalized: 'fake', isCorrect: false },
    ])
    expect(drafts).toHaveLength(2)
    expect(drafts.find((d) => !d.isTruth)?.authorIds).toEqual(['p2', 'p3'])
  })
  it('shuffle keeps every item and does not mutate its input', () => {
    const input = [1, 2, 3, 4]
    expect(shuffle(input, randomInt).sort()).toEqual([1, 2, 3, 4])
    expect(input).toEqual([1, 2, 3, 4])
  })
  it('shuffle rejects a broken random source instead of silently biasing', () => {
    expect(() => shuffle([1, 2, 3], () => 7)).toThrow(RangeError)
    expect(() => shuffle([1, 2, 3], () => 0.5)).toThrow(RangeError)
  })
})

describe('ballot shuffle fairness (crypto Fisher–Yates)', () => {
  // Chi-square critical values at p = 0.001, so a correct shuffle fails < 0.1% of runs.
  const CHI_0001 = { 3: 16.27, 4: 18.47, 23: 49.73 } as const
  const chi = (counts: number[], expected: number) =>
    counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0)

  it('puts the truth (always drafted first) in every slot equally often', () => {
    for (const size of [3, 4, 5]) {
      const trials = 30_000
      const counts = new Array(size).fill(0)
      const drafts = Array.from({ length: size }, (_, i) => ({ isTruth: i === 0, i }))
      for (let t = 0; t < trials; t++)
        counts[shuffle(drafts, randomInt).findIndex((d) => d.isTruth)]++
      const df = (size - 1) as 2 | 3 | 4
      const crit = df === 2 ? 13.82 : CHI_0001[df as 3 | 4]
      expect(chi(counts, trials / size)).toBeLessThan(crit)
      // No systematic "A": the first slot is within a few % of 1/size.
      expect(Math.abs(counts[0] / trials - 1 / size)).toBeLessThan(0.02)
    }
  })

  it('produces all 24 orderings of a 4-option ballot uniformly', () => {
    const trials = 48_000
    const seen = new Map<string, number>()
    for (let t = 0; t < trials; t++) {
      const k = shuffle(['T', 'b1', 'b2', 'b3'], randomInt).join('')
      seen.set(k, (seen.get(k) ?? 0) + 1)
    }
    expect(seen.size).toBe(24)
    expect(chi([...seen.values()], trials / 24)).toBeLessThan(CHI_0001[23])
  })

  it('has no round-to-round pattern: consecutive rounds rarely repeat the truth slot', () => {
    const rounds = 20_000
    let same = 0
    let prev = -1
    for (let r = 0; r < rounds; r++) {
      const pos = shuffle(['T', 'b1', 'b2', 'b3'], randomInt).indexOf('T')
      if (pos === prev) same++
      prev = pos
    }
    expect(Math.abs(same / rounds - 0.25)).toBeLessThan(0.02)
  })
})

describe('round state machine', () => {
  it('orders phases bluff → review → read → vote → reveal', () => {
    expect(PHASES).toEqual(['bluff', 'review', 'read', 'vote', 'reveal'])
    expect(hostStepFor('bluff')).toBe('closeAnswers')
    expect(hostStepFor('review')).toBe('lockBallot')
    expect(hostStepFor('read')).toBe('startVoting')
    expect(hostStepFor('vote')).toBe('reveal')
    expect(hostStepFor('reveal')).toBeNull()
    for (const step of Object.values(HOST_STEPS)) {
      expect(PHASES.indexOf(step.to)).toBe(PHASES.indexOf(step.from) + 1)
    }
  })
  it('never times out of review, read or reveal', () => {
    expect(phaseAfterTimeout('bluff')).toBe('review')
    expect(phaseAfterTimeout('vote')).toBe('reveal')
    expect(phaseAfterTimeout('review')).toBeNull()
    expect(phaseAfterTimeout('read')).toBeNull()
    expect(phaseAfterTimeout('reveal')).toBeNull()
  })
  it('shows the ballot from read onwards only', () => {
    expect(['bluff', 'review'].some((p) => ballotVisible(p as never))).toBe(false)
    expect(['read', 'vote', 'reveal'].every((p) => ballotVisible(p as never))).toBe(true)
  })
  it('letters ballot positions A, B, C…', () => {
    expect([0, 1, 2, 25, 26].map(ballotLetter)).toEqual(['A', 'B', 'C', 'Z', 'AA'])
  })
})

describe('computeRoundScores', () => {
  const options = [
    { id: 'T', isTruth: true, authorIds: [] },
    { id: 'B1', isTruth: false, authorIds: ['bob'] },
    { id: 'B2', isTruth: false, authorIds: ['cat', 'dan'] },
  ]
  it('awards 3 / 2 / 1-per-fooled', () => {
    const awards = computeRoundScores({
      correctPlayerIds: ['amy'],
      options,
      votes: [
        { playerId: 'bob', optionId: 'T' },
        { playerId: 'cat', optionId: 'B1' },
        { playerId: 'dan', optionId: 'B1' },
        { playerId: 'eve', optionId: 'B2' },
      ],
      multiplier: 1,
    })
    const total = (p: string) =>
      awards.filter((a) => a.playerId === p).reduce((s, a) => s + a.points, 0)
    expect(total('amy')).toBe(3)
    expect(total('bob')).toBe(2 + 2)
    expect(total('cat')).toBe(1)
    expect(total('dan')).toBe(1)
    expect(total('eve')).toBe(0)
  })
  it('doubles in the final and ignores self votes, duplicate votes and correct-submitter votes', () => {
    const awards = computeRoundScores({
      correctPlayerIds: ['amy'],
      options,
      votes: [
        { playerId: 'bob', optionId: 'B1' }, // self vote
        { playerId: 'amy', optionId: 'B1' }, // correct submitter
        { playerId: 'eve', optionId: 'T' },
        { playerId: 'eve', optionId: 'B1' }, // duplicate
      ],
      multiplier: 2,
    })
    expect(awards).toEqual(
      expect.arrayContaining([
        { playerId: 'amy', reason: 'correct_answer', points: 6 },
        { playerId: 'eve', reason: 'correct_vote', points: 4 },
      ]),
    )
    expect(awards.some((a) => a.playerId === 'bob')).toBe(false)
    expect(new Set(awards.map((a) => `${a.playerId}:${a.reason}`)).size).toBe(awards.length)
  })
})

describe('rankPlayers', () => {
  it('shares places on ties', () => {
    const r = rankPlayers([
      { name: 'A', score: 5 },
      { name: 'B', score: 7 },
      { name: 'C', score: 5 },
    ])
    expect(r.map((p) => p.place)).toEqual([1, 2, 2])
  })
})

describe('podium', () => {
  const places = (...scores: number[]) =>
    podium(rankPlayers(scores.map((score, i) => ({ name: 'ABCDEFGH'[i], score })))).map(
      (p) => `${p.name}${p.place}`,
    )
  it('shows the top three', () => {
    expect(places(9, 7, 5, 3)).toEqual(['A1', 'B2', 'C3'])
  })
  it('keeps everyone who tied for a podium place', () => {
    expect(places(9, 7, 5, 5, 3)).toEqual(['A1', 'B2', 'C3', 'D3'])
    expect(places(9, 7, 7, 7, 3)).toEqual(['A1', 'B2', 'C2', 'D2'])
    expect(places(9, 9, 9, 9, 3)).toEqual(['A1', 'B1', 'C1', 'D1'])
  })
  it('works with fewer than three players', () => {
    expect(places(4, 2)).toEqual(['A1', 'B2'])
    expect(places()).toEqual([])
  })
})
