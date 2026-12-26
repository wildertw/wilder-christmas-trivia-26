import { describe, expect, it } from 'vitest'
import { buildGameRecord, gameRecordCsv, type RecordRows } from './game-record'

const round = {
  id: 'r1',
  roundNumber: 1,
  category: 'Weird Words',
  prompt: 'Snollygoster',
  answer: 'A shrewd, unprincipled person',
  sourceNote: '',
  multiplier: 1,
  phase: 'reveal',
}
const rows: RecordRows = {
  players: [
    { id: 'trey', name: 'Trey', profileKey: 'Trey', score: 3 },
    { id: 'mom', name: 'Mom', profileKey: null, score: 2 },
    { id: 'dad', name: 'Dad', profileKey: null, score: 0 },
  ],
  rounds: [{ ...round, id: 'r2', roundNumber: 2, prompt: 'Gone Fishin', phase: 'vote' }, round],
  submissions: [
    { roundId: 'r1', playerId: 'trey', text: 'A crook', isCorrect: true },
    { roundId: 'r1', playerId: 'mom', text: '=A "snow" monster', isCorrect: false },
  ],
  options: [
    { id: 'o1', roundId: 'r1', text: round.answer, isTruth: true, authorIds: [] },
    { id: 'o2', roundId: 'r1', text: '=A "snow" monster', isTruth: false, authorIds: ['mom'] },
    { id: 'o3', roundId: 'r1', text: 'A sled', isTruth: false, authorIds: ['removed'] },
  ],
  votes: [
    { roundId: 'r1', playerId: 'dad', optionId: 'o2' },
    { roundId: 'r1', playerId: 'mom', optionId: 'o1' },
  ],
  scores: [
    { roundId: 'r1', playerId: 'trey', points: 3 },
    { roundId: 'r1', playerId: 'mom', points: 2 },
    { roundId: 'r1', playerId: 'mom', points: 1 },
  ],
}

describe('buildGameRecord', () => {
  const record = buildGameRecord(rows)
  const first = record.rounds[0].answers

  it('puts rounds in order and marks one that was never scored', () => {
    expect(record.rounds.map((r) => [r.number, r.revealed])).toEqual([
      [1, true],
      [2, false],
    ])
  })

  it('records what each player wrote, voted for and earned', () => {
    expect(first[0]).toMatchObject({ name: 'Trey', text: 'A crook', correct: true, points: 3 })
    expect(first[1]).toMatchObject({
      name: 'Mom',
      vote: { text: round.answer, isTruth: true, authors: [] },
      fooled: [{ name: 'Dad', profile: null }],
      points: 3,
    })
  })

  it('keeps "sent nothing" apart from an answer', () => {
    expect(first[2]).toMatchObject({ name: 'Dad', text: null, points: 0 })
    expect(first[2].vote).toMatchObject({ isTruth: false, authors: [{ name: 'Mom' }] })
  })

  it('shows the poster instead of a question for movie rounds', () => {
    const movie = { ...round, category: 'Mystery Movie Posters', prompt: 'Elf (2003)' }
    const posters = buildGameRecord({ ...rows, rounds: [movie] }, () => '/posters/elf.jpg')
    expect(posters.rounds[0]).toMatchObject({ poster: '/posters/elf.jpg', question: '' })
    expect(record.rounds[0].poster).toBeUndefined()
    expect(record.rounds[0].question).toBe('What does this word mean?')
  })

  it('still lists the bluff of a player who was removed', () => {
    expect(first[3]).toMatchObject({ name: 'Former player', text: 'A sled' })
  })
})

describe('gameRecordCsv', () => {
  const lines = gameRecordCsv(buildGameRecord(rows)).trimEnd().split('\r\n')

  it('has a header and one row per player per round', () => {
    expect(lines).toHaveLength(1 + 4 + 3)
    expect(lines[1]).toBe(
      '1,Weird Words,Snollygoster,"A shrewd, unprincipled person",Trey,A crook,Yes,,,,3,3',
    )
  })

  it('quotes text and stops a player’s answer from running as a formula', () => {
    expect(lines[2]).toContain('"\'=A ""snow"" monster"')
  })
})
