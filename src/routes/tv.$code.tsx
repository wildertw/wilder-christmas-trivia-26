import { PageCast, LoadingCast } from '@/components/game/show/PageCast'
import { FinalCast } from '@/components/game/show/TvCast'
import { championNamedAt, finaleBeats, podiumOrder } from '@/components/game/show/finale'
import { createFileRoute } from '@tanstack/react-router'
import { Check, Maximize, Trophy } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import '@/components/game/show/lobby.css'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/game/Avatar'
import { BallotBoard } from '@/components/game/BallotBoard'
import { Confetti } from '@/components/game/Confetti'
import { Countdown } from '@/components/game/Countdown'
import { GameRecap } from '@/components/game/GameRecap'
import { Leaderboard } from '@/components/game/Leaderboard'
import { QrCode } from '@/components/game/QrCode'
import { RevealBoard } from '@/components/game/RevealBoard'
import { RevealShow } from '@/components/game/RevealShow'
import { RoundHeader } from '@/components/game/RoundHeader'
import { Bulbs, DemoBanner, ShowTitle } from '@/components/game/ShowTitle'
import { useJoinUrl, useRoomPoll } from '@/lib/api'
import { useCredits } from '@/lib/credits'
import { podium, rankPlayers } from '@/lib/game-logic'
import { scoresBeforeRound, useRevealShow } from '@/lib/reveal-show'
import type { GameState } from '@/lib/types'
import { beatAt, cn } from '@/lib/utils'

const CharacterIntro = lazy(() => import('@/components/game/show/CharacterIntro'))
const ScoreCast = lazy(() =>
  import('@/components/game/show/TvCast').then((m) => ({ default: m.ScoreCast })),
)

export const Route = createFileRoute('/tv/$code')({
  head: () => ({ meta: [{ title: 'TV | Wilderdash 2026' }] }),
  component: TvPage,
})

function TvPage() {
  const { code: raw } = Route.useParams()
  const code = raw.toUpperCase()
  const { state, error, clockOffset } = useRoomPoll<GameState>(`/api/room/${code}/state`, {}, 1500)
  const url = useJoinUrl(code)
  const show = useRevealShow(state?.round, clockOffset)

  if (error?.status === 404) {
    return (
      <Center>
        <PageCast story="glasses" who="Richard" />
        <p className="font-display text-4xl text-primary">Room {code} not found</p>
      </Center>
    )
  }
  if (!state) {
    return (
      <Center>
        <div>
          <ShowTitle size="lg" />
          <LoadingCast caption="Setting up the TV…" />
        </div>
      </Center>
    )
  }

  const { room, round } = state
  // Once the ballot is up, shrink the question so all the answers fit on a 1080p TV.
  const compact = !!round && ['read', 'vote', 'reveal'].includes(round.phase)
  // While players write answers (or the host checks them), use the whole screen for the question.
  const hero = !!round && ['bluff', 'review'].includes(round.phase)
  // Before round 1 the leaderboard is all ties at 0 and the QR is already big, so the lobby gets the full width.
  const inLobby = room.status === 'lobby' || !round
  // During the staged reveal, hold this round's points back so the leaderboard doesn't spoil it.
  const showing = !!show && !show.done && room.status === 'playing'
  // On the results board the cast stretches into whatever height the answers leave free.
  const results = round?.phase === 'reveal' && room.status === 'playing' && !showing
  const boardPlayers =
    showing && round?.reveal ? scoresBeforeRound(state.players, round.reveal.awards) : state.players
  return (
    <div className="min-h-svh flex flex-col">
      {room.demo && <DemoBanner />}
      <Bulbs />
      <div
        className={cn(
          'flex-1 grid',
          room.status === 'finished' && !inLobby && 'tv-finished min-h-[calc(100svh-28px)]',
          !inLobby && 'gap-6 p-6 xl:p-10 lg:grid-cols-[1fr_22rem]',
        )}
      >
        <main
          className={cn('min-w-0', (hero || inLobby || results) && 'flex flex-col justify-center')}
        >
          {inLobby ? (
            <Lobby state={state} url={url} />
          ) : room.status === 'finished' ? (
            <Finale state={state} />
          ) : (
            <div
              className={cn(
                compact ? 'space-y-4' : hero ? 'space-y-10' : 'space-y-6',
                results && 'flex flex-1 flex-col',
              )}
            >
              <RoundHeader
                round={round}
                totalRounds={room.totalRounds}
                large
                compact={compact}
                hero={hero}
              />
              <div className="flex justify-center">
                <Countdown
                  endsAt={round.endsAt}
                  pausedRemainingMs={round.pausedRemainingMs}
                  clockOffset={clockOffset}
                  size="lg"
                  className={
                    compact
                      ? 'px-4 py-1 text-4xl md:text-5xl'
                      : hero
                        ? 'px-8 py-3 text-7xl md:text-8xl'
                        : undefined
                  }
                />
              </div>
              {round.phase === 'bluff' && (
                <WhoIsDone
                  label="Answers in"
                  doneIds={round.submittedPlayerIds}
                  state={state}
                  hint="Grab your phone and write the real answer — or a bluff that fools everyone."
                />
              )}
              {round.phase === 'review' && (
                <div className="marquee p-8 text-center">
                  <p className="font-display text-4xl text-primary">Checking the answers…</p>
                  <p className="text-xl text-muted-foreground mt-2">
                    The host is looking for anyone who got it right.
                  </p>
                </div>
              )}
              {round.phase === 'read' && (
                <div className="space-y-4">
                  <div className="marquee p-5 text-center">
                    <p className="font-display text-3xl md:text-4xl text-primary">
                      Read the answers
                    </p>
                    <p className="text-xl text-muted-foreground mt-1">
                      Listen closely — voting opens when the host says go.
                    </p>
                  </div>
                  <BallotBoard ballot={round.ballot ?? []} large />
                </div>
              )}
              {round.phase === 'vote' && (
                <div className="space-y-4">
                  <p className="text-center text-2xl">
                    Which one is the truth? Vote on your phone!
                  </p>
                  <BallotBoard ballot={round.ballot ?? []} large />
                  <p className="text-center text-xl text-muted-foreground">
                    {round.votedPlayerIds.length} of {round.eligibleVoterCount ?? '?'} votes in
                  </p>
                </div>
              )}
              {round.phase === 'reveal' &&
                (showing && show ? (
                  <RevealShow round={round} show={show} />
                ) : (
                  <>
                    <div className="tv-results-cast">
                      <Suspense fallback={null}>
                        <ScoreCast key={round.number} round={round} players={state.players} />
                      </Suspense>
                    </div>
                    <RevealBoard round={round} large />
                  </>
                ))}
            </div>
          )}
        </main>
        {!inLobby && (
          <aside className="space-y-4">
            <div className="card-panel p-4 flex items-center gap-4">
              <QrCode value={url} size={120} label={`QR code to join room ${room.code}`} />
              <div>
                <p className="text-sm text-muted-foreground">Join at</p>
                <p className="text-sm break-all">
                  {url.replace(/^https?:\/\//, '').replace(/\/play\/.*/, '')}
                </p>
                <p className="font-display text-4xl text-primary tracking-widest">{room.code}</p>
              </div>
            </div>
            {/* The final standings wait until the podium has named the champion. */}
            <div
              className={room.status === 'finished' ? 'fade-beat' : undefined}
              style={
                room.status === 'finished'
                  ? beatAt(championNamedAt(state.players) + 350)
                  : undefined
              }
            >
              <Leaderboard players={boardPlayers} large animate />
            </div>
            <FullScreenButton className="w-full" />
          </aside>
        )}
      </div>
      {room.status === 'finished' && !inLobby && <EveryRound state={state} />}
      <Bulbs />
    </div>
  )
}

/** Below the podium: every question, answer and vote. The page rolls down to it by itself. */
function EveryRound({ state }: { state: GameState }) {
  useCredits(championNamedAt(state.players) + 15_000)
  return (
    <div className="px-6 pb-10 xl:px-10">
      <GameRecap code={state.room.code} large />
    </div>
  )
}

function FullScreenButton({ className }: { className?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      <Maximize aria-hidden /> Full screen
    </Button>
  )
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="min-h-svh grid place-items-center p-6">{children}</div>
}

function Lobby({ state, url }: { state: GameState; url: string }) {
  const [intro, setIntro] = useState(false)
  return (
    <div className="tv-lobby" data-wilder-zone="">
      <div className="lobby-ticket">
        <div className="marquee p-6 flex flex-col items-center gap-3">
          <QrCode value={url} size={300} label={`QR code to join room ${state.room.code}`} />
          <p className="text-lg">Scan to join · no account needed</p>
          <p className="font-display text-6xl text-primary tracking-[0.2em]">{state.room.code}</p>
        </div>
      </div>
      <div className="lobby-show">
        <ShowTitle size="lg" />
        <p className="text-center text-2xl text-muted-foreground">
          {state.room.totalRounds} rounds · {state.room.bluffSeconds}s to bluff ·{' '}
          {state.room.voteSeconds}s to vote
        </p>
        <ul className="flex flex-wrap justify-center gap-3" aria-label="Players who joined">
          {state.players.map((p) => (
            <li
              key={p.id}
              className="pop-in inline-flex items-center gap-3 rounded-full bg-secondary py-1.5 pl-1.5 pr-5 text-2xl font-semibold shadow-[0_3px_0_var(--red-deep)]"
            >
              <Avatar profile={p.profile} name={p.name} size="lg" />
              {p.name}
            </li>
          ))}
          {state.players.length === 0 && (
            <li className="text-xl text-muted-foreground">Waiting for the first player…</li>
          )}
        </ul>
        {state.players.length > 0 && (
          <p className="text-center font-display text-3xl text-primary" role="status">
            {state.players.length} {state.players.length === 1 ? 'player' : 'players'} in · waiting
            for the host to start
          </p>
        )}
      </div>
      <div className="lobby-foot">
        <Suspense fallback={null}>
          {intro ? (
            <CharacterIntro onDone={() => setIntro(false)} />
          ) : (
            <PageCast
              className="tv-parade"
              size="company"
              rotate
              spotlight="always"
              story="dance"
              who="Trey"
              greeting={state.players.map((p) => p.profile ?? '').join('|')}
            />
          )}
        </Suspense>
        <div className="lobby-controls">
          <Button
            variant="ghost"
            size="sm"
            className="motion-reduce:hidden"
            onClick={() => setIntro(true)}
          >
            Play intro
          </Button>
          <FullScreenButton />
        </div>
      </div>
    </div>
  )
}

function WhoIsDone({
  label,
  doneIds,
  state,
  hint,
}: {
  label: string
  doneIds: string[]
  state: GameState
  hint: string
}) {
  const done = new Set(doneIds)
  return (
    <div className="space-y-4 text-center">
      <p className="text-2xl text-muted-foreground">{hint}</p>
      <p className="font-display text-3xl text-primary">
        {label}: {doneIds.length} / {state.players.length}
      </p>
      <ul className="flex flex-wrap justify-center gap-3">
        {state.players.map((p) => (
          <li
            key={p.id}
            className={cn(
              'inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-5 text-2xl font-semibold border-2',
              done.has(p.id)
                ? 'bg-accent text-accent-foreground border-accent'
                : 'border-border opacity-70',
            )}
          >
            <Avatar profile={p.profile} name={p.name} size="md" />
            {done.has(p.id) && <Check className="inline size-5" aria-label="done" />}
            {p.name}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Finale({ state }: { state: GameState }) {
  const ranked = rankPlayers(state.players)
  const winners = ranked.filter((p) => p.place === 1)
  const steps = podium(ranked)
  // Third place rises first; the name lands last, and the family and the confetti go off with it.
  const places = steps.map((p) => p.place)
  const { at, nameMs } = finaleBeats(places)
  const order = podiumOrder(places)
  return (
    <>
      <Confetti at={nameMs + 150} />
      <div className="tv-finale space-y-8 text-center">
        <ShowTitle size="md" />
        <div className="marquee p-10 pop-in">
          <Trophy className="mx-auto size-20 text-primary" aria-hidden />
          <p className="text-2xl mt-2 uppercase tracking-widest">
            {winners.length > 1 ? 'Our 2026 co-champions' : 'Your 2026 champion'}
          </p>
          {winners.some((w) => w.profile) && (
            <div className="slam mt-4 flex justify-center gap-4" style={beatAt(nameMs)}>
              {winners.map((w) => (
                <Avatar
                  key={w.id}
                  profile={w.profile}
                  name={w.name}
                  size="xl"
                  className="size-32 ring-4"
                />
              ))}
            </div>
          )}
          <p
            className="slam font-display gold-text text-6xl md:text-8xl mt-2"
            style={beatAt(nameMs)}
          >
            {winners.map((w) => w.name).join(' & ') || '—'}
          </p>
          <p className="beat font-display text-3xl mt-3" style={beatAt(nameMs + 350)}>
            {winners[0]?.score ?? 0} points
          </p>
          <FinalCast players={state.players} />
        </div>
        {/* Clipped, so each column rises out of the floor. */}
        <div
          className="flex justify-center gap-2 items-end overflow-hidden pt-1 sm:gap-4"
          aria-label="Podium"
        >
          {steps.map((p, i) => (
            <div
              key={p.id}
              className="rise min-w-0 text-center flex flex-col items-center"
              style={{ ...beatAt(at(p.place)), order: order[i] }}
            >
              <Avatar profile={p.profile} name={p.name} size="lg" />
              <p className="max-w-full truncate text-xl font-semibold mt-1">{p.name}</p>
              <div
                className={cn(
                  'mt-2 w-28 rounded-t-lg bg-secondary font-display text-4xl grid place-items-center',
                  p.place === 1
                    ? 'h-36 bg-primary text-primary-foreground'
                    : p.place === 2
                      ? 'h-28'
                      : 'h-20',
                )}
              >
                {p.place}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
