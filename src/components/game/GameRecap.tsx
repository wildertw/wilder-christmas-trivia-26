import { useEffect, useState } from 'react'
import { Check, Star } from 'lucide-react'
import { api } from '@/lib/api'
import { rankPlayers } from '@/lib/game-logic'
import type { GameRecord, RecordAnswer, RecordPerson, RecordRound } from '@/lib/game-record'
import { cn } from '@/lib/utils'
import { Avatar, PlayerChip, PlayerColorsProvider, usePlayerCard } from './Avatar'

const RETRY_MS = 5000

/** The game over screens' look back at the whole game. Only mount it once the game is finished. */
export function GameRecap({ code, large }: { code: string; large?: boolean }) {
  const [record, setRecord] = useState<GameRecord | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stale = false
    let timer: ReturnType<typeof setTimeout> | undefined
    // Nobody is at the TV to press "try again", so it keeps trying by itself.
    const load = () =>
      api<GameRecord>(`/api/room/${code}/recap`).then(
        (data) => {
          if (!stale) setRecord(data)
        },
        () => {
          if (stale) return
          setFailed(true)
          timer = setTimeout(load, RETRY_MS)
        },
      )
    load()
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [code])

  if (!record) {
    return (
      <p role="status" className="card-panel p-4 text-center text-muted-foreground">
        {failed
          ? 'Couldn’t load the round by round results. Trying again…'
          : 'Loading every round…'}
      </p>
    )
  }
  if (!record.rounds.length) return null
  return <RecapBoard record={record} large={large} />
}

/** The scorecard, then a board for every question. */
export function RecapBoard({ record, large }: { record: GameRecord; large?: boolean }) {
  return (
    <PlayerColorsProvider players={record.players}>
      <div className={large ? 'space-y-8' : 'space-y-5'}>
        <Scorecard record={record} large={large} />
        <div
          className={cn(
            'grid items-start',
            large ? 'gap-6 xl:grid-cols-2' : 'gap-4 lg:grid-cols-2',
          )}
        >
          {record.rounds.map((round) => (
            <RoundBoard key={round.number} round={round} large={large} />
          ))}
        </div>
      </div>
    </PlayerColorsProvider>
  )
}

/** Points per player per round, like a bowling score sheet. */
function Scorecard({ record, large }: { record: GameRecord; large?: boolean }) {
  const best = record.rounds.map((r) => Math.max(...r.answers.map((a) => a.points)))
  return (
    <section aria-label="Scorecard" className={cn('card-panel', large ? 'p-6' : 'p-4')}>
      <h2 className={cn('font-display text-primary mb-3', large ? 'text-4xl' : 'text-xl')}>
        Scorecard
      </h2>
      {/* Focusable, so a keyboard can scroll it when the rounds don't fit. */}
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Points by round">
        <table
          className={cn(
            'w-full border-separate border-spacing-1 text-center tabular-nums',
            large ? 'text-2xl' : 'text-sm',
          )}
        >
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className="sticky left-0 bg-card px-2 text-left font-normal">
                Round
              </th>
              {record.rounds.map((r) => (
                <th key={r.number} scope="col" className="min-w-8 font-normal">
                  {r.number}
                  {r.multiplier > 1 && <span className="text-primary"> ×{r.multiplier}</span>}
                </th>
              ))}
              <th scope="col" className="px-2 font-normal">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rankPlayers(record.players).map((p) => (
              <tr key={p.id}>
                <th scope="row" className="sticky left-0 z-10 bg-card py-0.5 pr-2 text-left">
                  <span className="flex items-center gap-2">
                    <Avatar name={p.name} size={large ? 'md' : 'xs'} />
                    <span className={cn('truncate', large ? 'max-w-64' : 'max-w-24 sm:max-w-40')}>
                      {p.name}
                    </span>
                  </span>
                </th>
                {record.rounds.map((r, i) => {
                  const points = r.answers.find((a) => a.playerId === p.id)?.points ?? 0
                  return (
                    <td
                      key={r.number}
                      className={cn(
                        'rounded',
                        points === 0
                          ? 'bg-black/20 text-muted-foreground'
                          : points === best[i]
                            ? 'bg-primary font-bold text-primary-foreground'
                            : 'bg-primary/25 font-bold',
                      )}
                    >
                      {points}
                    </td>
                  )
                })}
                <td className="px-2 font-display text-primary">{p.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={cn('mt-2 text-muted-foreground', large ? 'text-xl' : 'text-sm')}>
        Solid gold is the most points in that round.
      </p>
    </section>
  )
}

function RoundBoard({ round, large }: { round: RecordRound; large?: boolean }) {
  // Best round first; players who tie stay in the order they joined.
  const answers = round.answers.slice().sort((a, b) => b.points - a.points)
  return (
    <section
      aria-label={`Round ${round.number}`}
      className={cn(
        'card-panel min-w-0 overflow-hidden',
        large ? 'p-6 space-y-4' : 'p-4 space-y-3',
      )}
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className={cn('text-muted-foreground', large ? 'text-xl' : 'text-sm')}>
            Round {round.number} · {round.category}
            {round.multiplier > 1 && ' · double points'}
            {!round.revealed && ' · game ended before the reveal'}
          </p>
          <h3
            className={cn(
              'font-display text-primary break-words text-balance',
              large ? 'text-3xl' : 'text-xl',
            )}
          >
            {round.prompt}
          </h3>
          {round.question && <p className={large ? 'text-xl' : 'text-sm'}>{round.question}</p>}
        </div>
        {round.poster && (
          <img
            src={round.poster}
            alt={`Movie poster: ${round.prompt}`}
            loading="lazy"
            className={cn('rounded', large ? 'h-40' : 'h-28')}
          />
        )}
      </div>
      <p className={cn('answer-card px-3 py-2 break-words', large && 'text-2xl')}>
        <span className="opacity-70">Real answer:</span> <strong>{round.answer}</strong>
      </p>
      <ul className="space-y-1.5">
        {answers.map((a) => (
          <AnswerRow key={a.playerId} answer={a} large={large} />
        ))}
      </ul>
    </section>
  )
}

function AnswerRow({ answer: a, large }: { answer: RecordAnswer; large?: boolean }) {
  const card = usePlayerCard()
  return (
    <li
      className="flex items-center gap-3 rounded-md border-l-8 bg-black/25 px-3 py-2"
      style={{ borderColor: card(a.name).background }}
    >
      <Avatar name={a.name} size={large ? 'lg' : 'md'} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-muted-foreground', large ? 'text-lg' : 'text-sm')}>{a.name}</p>
        {a.text ? (
          <p className={cn('font-semibold break-words leading-snug', large && 'text-2xl')}>
            {a.text}
          </p>
        ) : (
          <p className={cn('italic text-muted-foreground', large && 'text-2xl')}>No answer sent</p>
        )}
        <div
          className={cn(
            'mt-1 flex flex-wrap items-center gap-x-4 gap-y-1',
            large ? 'text-lg' : 'text-sm',
          )}
        >
          <VoteLine answer={a} />
          {a.fooled.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              Fooled <Faces people={a.fooled} />
            </span>
          )}
        </div>
      </div>
      <span
        className={cn(
          'shrink-0 font-display tabular-nums',
          large ? 'text-4xl' : 'text-2xl',
          a.points > 0 ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {a.points > 0 ? `+${a.points}` : 0}
        <span className="sr-only"> points</span>
      </span>
    </li>
  )
}

function VoteLine({ answer: { correct, vote } }: { answer: RecordAnswer }) {
  if (correct) {
    return (
      <span className="inline-flex items-center gap-1.5 text-primary">
        <Star className="size-[1.1em] fill-current" aria-hidden /> Knew the real answer
      </span>
    )
  }
  if (!vote) return <span className="text-muted-foreground">Didn’t vote</span>
  if (vote.isTruth) {
    return (
      <span className="inline-flex items-center gap-1.5 text-primary">
        <Check className="size-[1.1em]" aria-hidden /> Voted for the real answer
      </span>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      Voted for <Faces people={vote.authors} />
    </span>
  )
}

function Faces({ people }: { people: RecordPerson[] }) {
  return people.map((p, i) => <PlayerChip key={i} name={p.name} />)
}
