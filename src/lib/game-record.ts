import { questionFor, type Category, type ProfileKey } from './game-logic'

export interface RecordPerson {
  name: string
  profile: ProfileKey | null
}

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
  vote: { text: string; isTruth: boolean; authors: RecordPerson[] } | null
  /** The players who voted for this player's bluff. */
  fooled: RecordPerson[]
  points: number
}

export interface RecordRound {
  number: number
  category: Category
  prompt: string
  /** What was asked about the prompt; empty when the prompt is already a question. */
  question: string
  /** The original poster, for Mystery Movie Posters. */
  poster?: string
  answer: string
  sourceNote: string
  multiplier: number
  /** False only when the game ended before this round was scored. */
  revealed: boolean
  answers: RecordAnswer[]
}

/** Every question, answer, vote and point of one game. Contains the real answers. */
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

export function buildGameRecord(
  rows: RecordRows,
  posterFor: (prompt: string) => string | undefined = () => undefined,
): GameRecord {
  const known = new Map<string, RecordPerson>(
    rows.players.map((p) => [p.id, { name: p.name, profile: p.profileKey as ProfileKey | null }]),
  )
  const person = (id: string): RecordPerson => known.get(id) ?? { name: FORMER, profile: null }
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
          (id) => !known.has(id),
        )
        const poster =
          round.category === 'Mystery Movie Posters' ? posterFor(round.prompt) : undefined
        return {
          number: round.roundNumber,
          category: round.category as Category,
          prompt: round.prompt,
          question: poster ? '' : questionFor(round.category as Category, round.prompt),
          ...(poster ? { poster } : {}),
          answer: round.answer,
          sourceNote: round.sourceNote,
          multiplier: round.multiplier,
          revealed,
          answers: [...known.keys(), ...gone].map((id) => {
            const sub = subs.find((s) => s.playerId === id)
            const own = options.find((o) => o.authorIds.includes(id))
            const vote = votes.find((v) => v.playerId === id)
            const picked = vote && options.find((o) => o.id === vote.optionId)
            return {
              playerId: id,
              ...person(id),
              text: sub?.text ?? own?.text ?? null,
              correct: !!sub?.isCorrect,
              vote: picked
                ? {
                    text: picked.text,
                    isTruth: picked.isTruth,
                    authors: picked.authorIds.map(person),
                  }
                : null,
              fooled: own
                ? votes.filter((v) => v.optionId === own.id).map((v) => person(v.playerId))
                : [],
              points: scores.filter((s) => s.playerId === id).reduce((sum, s) => sum + s.points, 0),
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
      a.fooled.map((p) => p.name).join(', '),
      a.points,
      scoreOf.get(a.playerId) ?? '',
    ]),
  )
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
