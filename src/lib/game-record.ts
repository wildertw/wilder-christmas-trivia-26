import type { Category, ProfileKey } from './game-logic'

/** What one player did in one round. */
export interface RecordAnswer {
  playerId: string
  name: string
  profile: ProfileKey | null
  /** What they wrote, or null if they sent nothing. */
  text: string | null
  /** Their own answer was the real one (exact match or approved by the host). */
  correct: boolean
  /** The ballot answer they voted for, or null if they didn't vote. */
  vote: { text: string; isTruth: boolean } | null
  /** Names of the players who voted for this player's bluff. */
  fooled: string[]
  points: number
}

export interface RecordRound {
  number: number
  category: Category
  prompt: string
  answer: string
  sourceNote: string
  multiplier: number
  /** False only when the game ended before this round was scored. */
  revealed: boolean
  answers: RecordAnswer[]
}

/** Every question, answer, vote and point of one game. Host-only: it contains the real answers. */
export interface GameRecord {
  players: { id: string; name: string; profile: ProfileKey | null; score: number }[]
  rounds: RecordRound[]
}

/** The game in the room now, plus the finished ones "Play again" put away (newest first). */
export interface GameRecords {
  current: GameRecord | null
  saved: { id: string; savedAt: string; record: GameRecord }[]
}

const FORMER = 'Former player'

/** Rows as they are stored, already limited to one room. */
export interface RecordRows {
  players: { id: string; name: string; profileKey: string | null; score: number }[]
  rounds: {
    id: string
    roundNumber: number
    category: string
    prompt: string
    answer: string
    sourceNote: string
    multiplier: number
    phase: string
  }[]
  submissions: { roundId: string; playerId: string; text: string; isCorrect: boolean }[]
  options: { id: string; roundId: string; text: string; isTruth: boolean; authorIds: string[] }[]
  votes: { roundId: string; playerId: string; optionId: string }[]
  scores: { roundId: string; playerId: string; points: number }[]
}

export function buildGameRecord(rows: RecordRows): GameRecord {
  const nameOf = new Map(rows.players.map((p) => [p.id, p.name]))
  return {
    players: rows.players.map((p) => ({
      id: p.id,
      name: p.name,
      profile: p.profileKey as ProfileKey | null,
      score: p.score,
    })),
    rounds: rows.rounds
      .slice()
      .sort((a, b) => a.roundNumber - b.roundNumber)
      .map((round) => {
        const inRound = (row: { roundId: string }) => row.roundId === round.id
        const subs = rows.submissions.filter(inRound)
        const options = rows.options.filter(inRound)
        const votes = rows.votes.filter(inRound)
        const scores = rows.scores.filter(inRound)
        const revealed = round.phase === 'reveal'
        // Removing a player deletes their submission, but their bluff is still on the ballot.
        const gone = [...new Set(options.flatMap((o) => o.authorIds))].filter(
          (id) => !nameOf.has(id),
        )
        const people = [
          ...rows.players.map((p) => ({
            id: p.id,
            name: p.name,
            profile: p.profileKey as ProfileKey | null,
          })),
          ...gone.map((id) => ({ id, name: FORMER, profile: null })),
        ]
        return {
          number: round.roundNumber,
          category: round.category as Category,
          prompt: round.prompt,
          answer: round.answer,
          sourceNote: round.sourceNote,
          multiplier: round.multiplier,
          revealed,
          answers: people.map((person) => {
            const sub = subs.find((s) => s.playerId === person.id)
            const own = options.find((o) => o.authorIds.includes(person.id))
            const vote = votes.find((v) => v.playerId === person.id)
            const picked = vote && options.find((o) => o.id === vote.optionId)
            return {
              playerId: person.id,
              name: person.name,
              profile: person.profile,
              text: sub?.text ?? own?.text ?? null,
              correct: !!sub?.isCorrect,
              vote: picked ? { text: picked.text, isTruth: picked.isTruth } : null,
              fooled: own
                ? votes
                    .filter((v) => v.optionId === own.id)
                    .map((v) => nameOf.get(v.playerId) ?? FORMER)
                : [],
              points: scores
                .filter((s) => s.playerId === person.id)
                .reduce((sum, s) => sum + s.points, 0),
            }
          }),
        }
      }),
  }
}

/** Quote a CSV cell. Text a spreadsheet would run as a formula gets a leading apostrophe. */
function cell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = /^\s*[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** One row per player per round, ready for Google Sheets, Numbers or Excel. */
export function gameRecordCsv(record: GameRecord): string {
  const header = [
    'Round',
    'Category',
    'Question',
    'Real answer',
    'Player',
    'Their answer',
    'Knew it',
    'Voted for',
    'Vote was right',
    'Fooled',
    'Points',
    'Final score',
  ]
  const scoreOf = new Map(record.players.map((p) => [p.id, p.score]))
  const rows = record.rounds.flatMap((r) =>
    r.answers.map((a) => [
      r.number,
      r.category,
      r.prompt,
      r.answer,
      a.name,
      a.text ?? '',
      a.correct ? 'Yes' : 'No',
      a.vote?.text ?? '',
      a.vote ? (a.vote.isTruth ? 'Yes' : 'No') : '',
      a.fooled.join(', '),
      a.points,
      scoreOf.get(a.playerId) ?? '',
    ]),
  )
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
