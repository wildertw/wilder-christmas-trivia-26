import { useEffect, useState } from 'react'
import { BadgeCheck, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { rankPlayers } from '@/lib/game-logic'
import {
  gameRecordCsv,
  type GameRecord,
  type GameRecords,
  type RecordAnswer,
  type RecordRound,
} from '@/lib/game-record'
import { cn, saveFile } from '@/lib/utils'
import { Avatar, PlayerChip } from './Avatar'

const CURRENT = 'current'
const savedLabel = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Host-only look back at every answer: the game in the room now, plus the ones "Play again" saved.
 * `version` changes whenever there may be something new to load (a reveal, or a new game).
 */
export function AnswersTab({
  code,
  token,
  version,
}: {
  code: string
  token: string | null
  version: string
}) {
  const [games, setGames] = useState<GameRecords | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    api<GameRecords>(`/api/room/${code}/games`, { hostToken: token }).then(
      (data) => {
        if (stale) return
        setGames(data)
        setError(null)
      },
      (e) => {
        if (!stale) setError((e as Error).message)
      },
    )
    return () => {
      stale = true
    }
  }, [code, token, version, attempt])

  if (error) {
    return (
      <div role="alert" className="card-panel p-4 flex flex-wrap items-center gap-3">
        <p className="flex-1">Couldn’t load the answers. {error}</p>
        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    )
  }
  if (!games) {
    return <div className="card-panel h-64 animate-pulse motion-reduce:animate-none" aria-busy />
  }

  const list = [
    ...(games.current ? [{ id: CURRENT, label: 'This game', record: games.current }] : []),
    ...games.saved.map((g) => ({ id: g.id, label: savedLabel(g.savedAt), record: g.record })),
  ]
  const game = list.find((g) => g.id === picked) ?? list[0]
  if (!game) {
    return (
      <div className="card-panel p-5">
        <h2 className="font-display text-primary text-xl">No answers yet</h2>
        <p className="text-sm text-muted-foreground">
          Each round shows up here after its reveal, with everyone’s answers and votes.
        </p>
      </div>
    )
  }

  function download() {
    const name = game.id === CURRENT ? '' : `-${game.label.replace(/[^a-z0-9]+/gi, '-')}`
    // The byte-order mark makes Excel read the file as UTF-8.
    saveFile(
      `wilderdash-answers-${code}${name}.csv`,
      '\uFEFF' + gameRecordCsv(game.record),
      'text/csv',
    )
  }

  return (
    <div className="space-y-5">
      <div className="card-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-primary text-xl">Everyone’s answers</h2>
          <p className="text-sm text-muted-foreground">
            {game.id === CURRENT
              ? 'Only you can see this page. “Play again” saves the finished game here first.'
              : `Only you can see this page. This game was saved ${game.label}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {list.length > 1 && (
            <select
              aria-label="Choose a game"
              className="rounded-md border bg-background text-sm px-2 h-9"
              value={game.id}
              onChange={(e) => setPicked(e.target.value)}
            >
              {list.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.id === CURRENT ? g.label : `Saved ${g.label}`}
                </option>
              ))}
            </select>
          )}
          <Button onClick={download}>
            <Download aria-hidden /> Download spreadsheet
          </Button>
        </div>
      </div>
      <Scores record={game.record} />
      {game.record.rounds.map((round) => (
        <RoundAnswers key={round.number} round={round} />
      ))}
    </div>
  )
}

function Scores({ record }: { record: GameRecord }) {
  return (
    <section aria-label="Scores" className="card-panel p-4">
      <h3 className="font-display text-primary mb-2">Scores</h3>
      <ol className="flex flex-wrap gap-2">
        {rankPlayers(record.players).map((p) => (
          <li
            key={p.id}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/25 py-1 pl-1 pr-3 text-sm"
          >
            <Avatar profile={p.profile} name={p.name} size="xs" />
            <span>
              {p.place}. <strong>{p.name}</strong> {p.score}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function RoundAnswers({ round }: { round: RecordRound }) {
  return (
    <section aria-label={`Round ${round.number}`} className="card-panel p-4 space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          Round {round.number} · {round.category}
          {round.multiplier > 1 && ' · double points'}
          {!round.revealed && ' · game ended before the reveal'}
        </p>
        <h3 className="font-display text-primary text-xl break-words">{round.prompt}</h3>
      </div>
      <p className="answer-card px-3 py-2 break-words">
        <span className="opacity-70">Real answer:</span> <strong>{round.answer}</strong>
      </p>
      <ul className="grid gap-2 md:grid-cols-2">
        {round.answers.map((a) => (
          <PlayerAnswer key={a.playerId} answer={a} />
        ))}
      </ul>
    </section>
  )
}

function PlayerAnswer({ answer: a }: { answer: RecordAnswer }) {
  return (
    <li className="rounded-md bg-black/25 p-3 space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <PlayerChip profile={a.profile} name={a.name} />
        <span className={cn('text-sm', a.points > 0 && 'font-bold text-primary')}>
          {a.points > 0 ? `+${a.points}` : '0'}
        </span>
      </div>
      {a.text ? (
        <p className="font-semibold break-words">{a.text}</p>
      ) : (
        <p className="italic text-muted-foreground">No answer sent</p>
      )}
      <div className="text-sm text-muted-foreground space-y-0.5 break-words">
        {a.correct && (
          <p className="flex items-center gap-1 text-primary">
            <BadgeCheck className="size-4" aria-hidden /> Knew the real answer
          </p>
        )}
        {a.vote && (
          <p>{a.vote.isTruth ? 'Voted for the real answer' : `Fell for “${a.vote.text}”`}</p>
        )}
        {a.fooled.length > 0 && <p>Fooled {a.fooled.join(', ')}</p>}
      </div>
    </li>
  )
}
