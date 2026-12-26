import { Corner, PageCast, LoadingCast } from '@/components/game/show/PageCast'
import { ScoreCast, FinalCast } from '@/components/game/show/TvCast'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowUp,
  ArrowDown,
  Star,
  X,
  BadgeCheck,
  Bot,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FastForward,
  KeyRound,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Timer,
  Trash2,
  Upload,
  UserX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AnswersTab } from '@/components/game/AnswersTab'
import { Avatar } from '@/components/game/Avatar'
import { BallotBoard } from '@/components/game/BallotBoard'
import { Countdown } from '@/components/game/Countdown'
import { GameRecap } from '@/components/game/GameRecap'
import { QrCode } from '@/components/game/QrCode'
import { RevealBoard } from '@/components/game/RevealBoard'
import { RoundHeader, phaseLabel } from '@/components/game/RoundHeader'
import { DemoBanner } from '@/components/game/ShowTitle'
import { api, consumeHashParam, joinUrl, tokens, useOrigin, useRoomPoll } from '@/lib/api'
import { CATEGORIES, rankPlayers, type Category } from '@/lib/game-logic'
import { revealStepLabel, useRevealShow } from '@/lib/reveal-show'
import type { BankQuestion, HostState } from '@/lib/types'
import { cn, saveFile } from '@/lib/utils'

export const Route = createFileRoute('/host/$code')({
  head: () => ({
    meta: [{ title: 'Host | Wilderdash 2026' }, { name: 'robots', content: 'noindex' }],
  }),
  component: HostPage,
})

function HostPage() {
  const { code: raw } = Route.useParams()
  const code = raw.toUpperCase()
  const [token, setToken] = useState<string | null>(null)
  const [tab, setTab] = useState('game')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const fromHash = consumeHashParam('host')
    if (fromHash) tokens.setHost(code, fromHash)
    // One-time client-only read after hydration (localStorage + URL hash, see AGENTS.md).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(tokens.getHost(code))
    setReady(true)
  }, [code])

  const { state, error, refresh, clockOffset } = useRoomPoll<HostState>(
    ready && token ? `/api/room/${code}/host` : null,
    { hostToken: token },
  )

  if (!ready) return <LoadingCast caption="Opening the host console…" />
  if (!token || error?.status === 401) {
    return (
      <TokenGate
        code={code}
        invalid={!!token && error?.status === 401}
        onToken={(t) => {
          tokens.setHost(code, t)
          setToken(t)
        }}
      />
    )
  }
  if (error?.status === 404) {
    return (
      <main className="mx-auto max-w-reading p-6 text-center">
        <PageCast story="peek" who="Ashley" />
        <p className="font-display text-2xl text-primary">Room {code} not found</p>
        <Button asChild className="mt-4">
          <Link to="/">Back to start</Link>
        </Button>
      </main>
    )
  }
  if (!state) {
    return (
      <main className="p-6">
        <LoadingCast caption="Opening the host console…" />
      </main>
    )
  }

  return (
    <div className="min-h-svh">
      {state.room.demo && <DemoBanner />}
      <header className="border-b border-border/50 bg-black/25">
        <div className="mx-auto max-w-content px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Host console</p>
            <h1 className="font-display gold-text text-2xl">Room {state.room.code}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <a href={`/tv/${code}`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Open TV display
              </a>
            </Button>
          </div>
        </div>
      </header>
      {error && (
        <p role="status" className="bg-secondary text-center text-sm py-1">
          {error.message}
        </p>
      )}
      <main className="mx-auto max-w-content px-4 sm:px-6 py-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4 h-auto w-full flex-wrap sm:w-auto bg-black/30 [&>button]:min-h-10 [&>button]:px-1.5 sm:[&>button]:px-3 [&>button]:text-sm">
            <TabsTrigger value="game">Game</TabsTrigger>
            <TabsTrigger value="bank">
              Question bank
              {state.host.unverifiedCount > 0 && (
                <span className="ml-1 rounded-full bg-secondary px-1.5 text-xs text-secondary-foreground">
                  {state.host.unverifiedCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="answers">Answers</TabsTrigger>
            <TabsTrigger value="room">Room & links</TabsTrigger>
          </TabsList>
          <TabsContent value="game">
            <GameTab
              openBank={() => setTab('bank')}
              openAnswers={() => setTab('answers')}
              state={state}
              code={code}
              token={token}
              refresh={refresh}
              clockOffset={clockOffset}
            />
          </TabsContent>
          <TabsContent value="bank">
            <BankTab
              code={code}
              token={token}
              state={state}
              refresh={refresh}
              back={() => setTab('game')}
            />
          </TabsContent>
          <TabsContent value="answers">
            <AnswersTab
              code={code}
              token={token}
              version={`${state.room.status}:${state.round?.number}:${state.round?.phase}`}
            />
          </TabsContent>
          <TabsContent value="room">
            <RoomTab code={code} token={token} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

function TokenGate({
  code,
  invalid,
  onToken,
}: {
  code: string
  invalid: boolean
  onToken: (t: string) => void
}) {
  const [value, setValue] = useState('')
  return (
    <main className="mx-auto max-w-reading px-4 py-16">
      <form
        className="marquee p-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) onToken(value.trim())
        }}
      >
        <h1 className="font-display text-2xl text-primary flex items-center gap-2">
          <Corner who="Richard" /> Host key needed for {code}
        </h1>
        <p className="text-muted-foreground text-sm">
          {invalid
            ? 'That host key doesn’t match this room.'
            : 'This browser doesn’t have the host key for this room. Open your saved host recovery link, or paste the key here.'}
        </p>
        <div className="space-y-2">
          <Label htmlFor="hk">Host key</Label>
          <Input
            id="hk"
            type="password"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="bg-black/25"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit">Unlock host controls</Button>
          <Button asChild variant="ghost">
            <Link to="/tv/$code" params={{ code }}>
              Just show the TV
            </Link>
          </Button>
        </div>
      </form>
    </main>
  )
}

function useHostAction(code: string, token: string | null, refresh: () => void) {
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async <T,>(body: Record<string, unknown>, success?: string): Promise<T | null> => {
      setBusy(true)
      try {
        const r = await api<T>(`/api/room/${code}/host`, { method: 'POST', body, hostToken: token })
        if (success) toast.success(success)
        refresh()
        return r
      } catch (err) {
        toast.error((err as Error).message)
        return null
      } finally {
        setBusy(false)
      }
    },
    [code, token, refresh],
  )
  return { run, busy }
}

function GameTab({
  openBank,
  openAnswers,
  state,
  code,
  token,
  refresh,
  clockOffset,
}: {
  state: HostState
  code: string
  token: string | null
  refresh: () => void
  openBank: () => void
  openAnswers: () => void
  clockOffset: number
}) {
  const { run, busy } = useHostAction(code, token, refresh)
  const { room, round, host } = state
  const show = useRevealShow(round, clockOffset)
  const [confirmEnd, setConfirmEnd] = useState(false)
  // The answer key stays hidden while the lettered answers are on screen, unless the host asks.
  const [keyFor, setKeyFor] = useState<number | null>(null)
  const showKey = !!round && keyFor === round.number
  const ballotLocked = !!round && (round.phase === 'read' || round.phase === 'vote')

  const choosing =
    host.plan.mode === 'choice' && round?.phase === 'reveal' && round.number < room.totalRounds
  const advanceLabel = !round
    ? ''
    : {
        bluff: 'Close answers',
        review: 'Lock & shuffle ballot',
        read: `Start voting (${room.voteSeconds}s)`,
        vote: 'Reveal the truth',
        reveal: round.number >= room.totalRounds ? 'Show final results' : 'Next round',
      }[round.phase]
  const advanceBody = !round
    ? {}
    : round.phase === 'review'
      ? { action: 'lockBallot', round: round.number }
      : round.phase === 'read'
        ? { action: 'startVoting', round: round.number }
        : { action: 'advance', from: round.phase, round: round.number }
  const keyById = new Map((host.ballotKey ?? []).map((k) => [k.id, k]))
  // Who would be cut off if the host moves on now (answers still being written, votes missing).
  const correctIds = new Set(host.submissions.filter((s) => s.isCorrect).map((s) => s.playerId))
  const notDone = !round
    ? []
    : round.phase === 'bluff'
      ? state.players.filter((p) => !round.submittedPlayerIds.includes(p.id))
      : round.phase === 'vote'
        ? state.players.filter((p) => !correctIds.has(p.id) && !round.votedPlayerIds.includes(p.id))
        : []
  // Keyed to the round and phase, so the dialog closes itself if the timer runs out first.
  const phaseKey = round ? `${round.number}:${round.phase}` : ''
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  const confirmAdvance = !!round && confirmFor === phaseKey
  const setConfirmAdvance = (open: boolean) => setConfirmFor(open ? phaseKey : null)
  async function advance() {
    if (notDone.length > 0 && !confirmAdvance) {
      setConfirmAdvance(true)
      return
    }
    await run(advanceBody)
    setConfirmAdvance(false)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="space-y-5 min-w-0" aria-label="Game controls">
        {(room.status === 'lobby' || choosing) && (
          <div className="card-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-primary">{modes[host.plan.mode]}</h2>
              <p className="text-sm">
                {host.plan.mode === 'random'
                  ? 'Open the question bank to pick your own questions.'
                  : host.nextPrompt
                    ? 'Up next · ' + host.nextPrompt
                    : 'Choose a question before starting the round.'}
              </p>
            </div>
            <Button variant="outline" onClick={openBank}>
              {choosing ? 'Choose next question' : 'Choose questions'}
            </Button>
          </div>
        )}
        {room.status === 'lobby' && <LobbyPanel state={state} run={run} busy={busy} />}

        {room.status === 'finished' && (
          <div className="marquee p-6 space-y-4 text-center">
            <FinalCast players={state.players} />
            <p className="font-display text-3xl text-primary">Game over!</p>
            <p className="text-muted-foreground">The TV is showing the champion and podium.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={openAnswers}>
                <Download aria-hidden /> Save the answers
              </Button>
              <Button
                onClick={() =>
                  run(
                    { action: 'playAgain' },
                    'New game ready: same players, scores reset. The last game is saved in Answers.',
                  )
                }
                disabled={busy}
              >
                <RotateCcw aria-hidden /> Play again with the same players
              </Button>
            </div>
          </div>
        )}

        {room.status === 'finished' && <GameRecap code={code} />}

        {room.status === 'playing' && round && (
          <>
            <div className="card-panel p-5 space-y-4">
              <RoundHeader round={round} totalRounds={room.totalRounds} />
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span className="rounded-full bg-black/30 px-3 py-1 text-sm font-semibold">
                  {phaseLabel(round.phase)}
                </span>
                <Countdown
                  endsAt={round.endsAt}
                  pausedRemainingMs={round.pausedRemainingMs}
                  clockOffset={clockOffset}
                />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {(round.phase === 'bluff' || round.phase === 'vote') &&
                  (round.pausedRemainingMs != null ? (
                    <Button
                      variant="outline"
                      onClick={() => run({ action: 'resume' })}
                      disabled={busy}
                    >
                      <Play aria-hidden /> Resume timer
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => run({ action: 'pause' })}
                      disabled={busy}
                    >
                      <Pause aria-hidden /> Pause timer
                    </Button>
                  ))}
                {(round.phase === 'bluff' || round.phase === 'vote') && (
                  <Button
                    variant="outline"
                    onClick={() => run({ action: 'addTime', seconds: 15 })}
                    disabled={busy}
                  >
                    <Timer aria-hidden /> +15s
                  </Button>
                )}
              </div>
              <div className="flex justify-center border-t border-white/10 pt-4">
                <Button
                  size="lg"
                  onClick={() => void advance()}
                  disabled={busy || (choosing && !host.plan.next)}
                  className="font-display"
                >
                  <FastForward aria-hidden /> {advanceLabel}
                </Button>
              </div>
            </div>
            <Dialog open={confirmAdvance} onOpenChange={setConfirmAdvance}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {round.phase === 'bluff' ? 'Close answers now?' : 'Reveal the truth now?'}
                  </DialogTitle>
                  <DialogDescription>
                    {round.phase === 'bluff' ? 'Still writing: ' : 'Haven’t voted yet: '}
                    {notDone.map((p) => p.name).join(', ')}.{' '}
                    {round.phase === 'bluff'
                      ? 'They won’t get an answer in this round.'
                      : 'They won’t get a vote in this round.'}
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setConfirmAdvance(false)}>
                    Keep waiting
                  </Button>
                  <Button onClick={() => void advance()} disabled={busy}>
                    {round.phase === 'bluff' ? 'Close answers' : 'Reveal the truth'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {ballotLocked && !showKey ? (
              <div className="card-panel p-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Answer key hidden so you can read the ballot aloud without giving it away.
                </p>
                <Button variant="outline" size="sm" onClick={() => setKeyFor(round.number)}>
                  <Eye aria-hidden /> Show answer key
                </Button>
              </div>
            ) : (
              <div className="answer-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-widest opacity-70">
                    Real answer · host eyes only
                  </p>
                  {host.verified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-green-800">
                      <BadgeCheck className="size-4" aria-hidden /> Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-800">
                      <ShieldAlert className="size-4" aria-hidden /> Not yet verified
                    </span>
                  )}
                </div>
                <p className="font-display text-xl">{host.answer}</p>
                {host.sourceNote && (
                  <p className="text-sm mt-1 opacity-80">Source: {host.sourceNote}</p>
                )}
                {ballotLocked && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={() => setKeyFor(null)}
                  >
                    <EyeOff aria-hidden /> Hide answer key
                  </Button>
                )}
              </div>
            )}

            {(round.phase === 'bluff' || round.phase === 'review') && (
              <SubmissionReview state={state} run={run} busy={busy} />
            )}
            {ballotLocked && (
              <div className="card-panel p-4 space-y-2">
                <h3 className="font-display text-primary">
                  {round.phase === 'read'
                    ? 'Read these aloud — voting is closed until you start it'
                    : `Ballot · ${round.votedPlayerIds.length} of ${round.eligibleVoterCount} votes in`}
                </h3>
                {round.phase === 'read' && (
                  <p className="text-sm text-muted-foreground">
                    Same order and letters as the TV and phones. No timer is running. Press “Start
                    voting” when you’re done to give players the full {room.voteSeconds}s.
                  </p>
                )}
                <BallotBoard
                  ballot={round.ballot ?? []}
                  annotate={
                    showKey
                      ? (id) => {
                          const k = keyById.get(id)
                          if (!k) return null
                          return (
                            <span className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                              {k.isTruth ? (
                                '★ TRUTH'
                              ) : (
                                <>
                                  Bluff by
                                  {k.authorTags.length
                                    ? k.authorTags.map((t) => (
                                        <span key={t.id} className="inline-flex items-center gap-1">
                                          <Avatar profile={t.profile} name={t.name} size="xs" />
                                          {t.name}
                                        </span>
                                      ))
                                    : ' unknown'}
                                </>
                              )}
                            </span>
                          )
                        }
                      : undefined
                  }
                />
              </div>
            )}
            {round.phase === 'reveal' && show && !show.done && (
              <p
                role="status"
                className="rounded-md bg-black/25 px-3 py-2 text-sm text-muted-foreground"
              >
                The TV is revealing:{' '}
                <strong className="text-foreground">
                  {revealStepLabel(show.steps, show.index)}
                </strong>
                . Full results in {Math.ceil(show.totalLeftMs / 1000)}s.
              </p>
            )}
            {round.phase === 'reveal' && (
              <>
                <RevealBoard round={round} />
                {(!show || show.done) && (
                  <ScoreCast key={round.number} round={round} players={state.players} />
                )}
              </>
            )}

            <div className="text-right">
              <Button variant="ghost" size="sm" onClick={() => setConfirmEnd(true)}>
                End game early
              </Button>
            </div>
            <Dialog open={confirmEnd} onOpenChange={setConfirmEnd}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>End the game now?</DialogTitle>
                  <DialogDescription>
                    Current scores become final and the TV shows the winner.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setConfirmEnd(false)}>
                    Keep playing
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={async () => {
                      await run({ action: 'endGame' })
                      setConfirmEnd(false)
                    }}
                  >
                    End game
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}
      </section>

      <aside className="space-y-4">
        <PlayersPanel state={state} code={code} run={run} />
      </aside>
    </div>
  )
}

type Run = <T>(body: Record<string, unknown>, success?: string) => Promise<T | null>

function LobbyPanel({ state, run, busy }: { state: HostState; run: Run; busy: boolean }) {
  const { room, host } = state
  const [bluff, setBluff] = useState(room.bluffSeconds)
  const [vote, setVote] = useState(room.voteSeconds)
  const [total, setTotal] = useState(room.totalRounds)
  const humans = state.players.filter((p) => !p.isBot).length
  const pickedSettings = {
    bluffSeconds: bluff,
    voteSeconds: vote,
    totalRounds: host.plan.mode === 'selected' ? room.totalRounds : total,
  }
  const dirty =
    bluff !== room.bluffSeconds ||
    vote !== room.voteSeconds ||
    (host.plan.mode !== 'selected' && total !== room.totalRounds)
  async function start() {
    // Save edits the host typed but didn't save, so the show runs with what's on screen.
    if (dirty) {
      const saved = await run({ action: 'settings', settings: pickedSettings })
      if (saved === null) return
    }
    await run({ action: 'start' }, 'Lights, camera, Christmas!')
  }
  return (
    <div className="marquee p-6 space-y-5">
      <div>
        <PageCast
          size="company"
          className="host-cast"
          story="snooze"
          who="Richard"
          rotate
          spotlight="tap"
          greeting={state.players.map((p) => p.profile ?? '').join('|')}
        />
        <h2 className="font-display text-2xl text-primary">Waiting in the green room</h2>
        <p className="text-muted-foreground">
          {state.players.length} player{state.players.length === 1 ? '' : 's'} joined. Put the TV
          display up so everyone can scan the QR code.
        </p>
      </div>
      {host.unverifiedCount > 0 && (
        <p className="rounded bg-secondary/80 p-3 text-sm">
          <ShieldAlert className="inline size-4 mr-1" aria-hidden />
          {host.unverifiedCount} question{host.unverifiedCount === 1 ? '' : 's'} not yet verified.
          Check them in the Question bank tab before playing (optional, but recommended).
        </p>
      )}
      <form
        className="grid gap-3 sm:grid-cols-4 items-end"
        onSubmit={(e) => {
          e.preventDefault()
          run({ action: 'settings', settings: pickedSettings }, 'Settings saved')
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="s-bluff">Answer time (s)</Label>
          <Input
            id="s-bluff"
            type="number"
            min={15}
            max={300}
            value={bluff}
            onChange={(e) => setBluff(Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-vote">Vote time (s)</Label>
          <Input
            id="s-vote"
            type="number"
            min={10}
            max={180}
            value={vote}
            onChange={(e) => setVote(Number(e.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-total">Rounds</Label>
          <Input
            id="s-total"
            disabled={host.plan.mode === 'selected'}
            type="number"
            min={1}
            max={30}
            value={host.plan.mode === 'selected' ? host.plan.queue.length : total}
            onChange={(e) => setTotal(Number(e.target.value))}
          />
        </div>
        <Button type="submit" variant="outline" disabled={busy}>
          Save settings
        </Button>
      </form>
      {dirty && (
        <p className="text-sm text-primary" role="status">
          You have unsaved changes. Starting the show saves them first.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        The last round is the double-points final.{' '}
        {host.plan.mode === 'selected'
          ? 'Your lineup sets the round count.'
          : host.plan.mode === 'choice'
            ? 'Pick each question before its round.'
            : 'Questions rotate through seven categories.'}{' '}
        You have {host.bankCount} questions in the bank.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          className="font-display text-lg"
          disabled={
            busy || state.players.length < 2 || (host.plan.mode !== 'random' && !host.nextPrompt)
          }
          onClick={() => void start()}
        >
          <Play aria-hidden /> Start the show
        </Button>
        {room.demo && (
          <Button
            variant="outline"
            onClick={() => run({ action: 'addDemoPlayers' })}
            disabled={busy}
          >
            <Bot aria-hidden /> Add demo elves
          </Button>
        )}
      </div>
      {state.players.length < 2 && (
        <p className="text-sm text-muted-foreground">
          Need at least 2 players to start
          {humans === 0 && room.demo ? ' — join from your phone too!' : '.'}
        </p>
      )}
    </div>
  )
}

function SubmissionReview({ state, run, busy }: { state: HostState; run: Run; busy: boolean }) {
  const round = state.round!
  const subs = state.host.submissions
  const missing = state.players.filter((p) => !round.submittedPlayerIds.includes(p.id))
  return (
    <div className="card-panel p-4 space-y-3">
      <div>
        <h3 className="font-display text-primary">
          Answers · {subs.length} of {state.players.length}
        </h3>
        <p className="text-sm text-muted-foreground">
          Accept minor spelling differences and equivalent wording. For posters, require both the
          title and the plot. Exact matches are approved automatically. Approved players get +
          {3 * round.multiplier} and skip voting; their text stays off the ballot. When you’re
          happy, lock the ballot — it gets shuffled once and approvals are final.
        </p>
      </div>
      {subs.length === 0 ? (
        <p className="text-muted-foreground italic">No answers yet.</p>
      ) : (
        <ul className="space-y-2">
          {subs.map((s) => (
            <li
              key={s.id}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2',
                s.isCorrect ? 'bg-primary/20 ring-1 ring-primary' : 'bg-black/20',
              )}
            >
              <Avatar profile={s.playerProfile} name={s.playerName} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold break-words">{s.text}</p>
                <p className="text-xs text-muted-foreground">
                  {s.playerName}
                  {s.autoMatch && ' · exact match'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id={`ok-${s.id}`}
                  checked={s.isCorrect}
                  disabled={busy || s.autoMatch}
                  onCheckedChange={(v) =>
                    run({ action: 'setCorrect', submissionId: s.id, isCorrect: v })
                  }
                  aria-label={`Mark ${s.playerName}'s answer as correct`}
                />
                <Label htmlFor={`ok-${s.id}`} className="text-xs">
                  Correct
                </Label>
              </div>
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && round.phase === 'bluff' && (
        <p className="text-xs text-muted-foreground">
          Still writing: {missing.map((m) => m.name).join(', ')}
        </p>
      )}
    </div>
  )
}

function PlayersPanel({ state, code, run }: { state: HostState; code: string; run: Run }) {
  const [link, setLink] = useState<{ name: string; url: string } | null>(null)
  const [remove, setRemove] = useState<{ id: string; name: string } | null>(null)
  const [relink, setRelink] = useState<{ id: string; name: string } | null>(null)
  // Before the first round everyone has 0, so keep join order; once it starts, rank by score.
  const started = state.room.status !== 'lobby'
  const rows = started ? rankPlayers(state.players) : state.players.map((p) => ({ ...p, place: 0 }))
  return (
    <section className="card-panel p-4" aria-label="Players">
      <h2 className="font-display text-lg text-primary mb-2">
        {started ? 'Players & scores' : 'Players'} ({state.players.length})
      </h2>
      <ul className="space-y-1">
        {rows.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded bg-black/15 px-2 py-1">
            {started && (
              <span
                className="w-5 shrink-0 text-center font-display text-primary"
                aria-label={`place ${p.place}`}
              >
                {p.place}
              </span>
            )}
            <span
              className={cn('size-2 rounded-full', p.online ? 'bg-accent' : 'bg-muted-foreground')}
              aria-label={p.online ? 'online' : 'away'}
            />
            <Avatar profile={p.profile} name={p.name} size="sm" />
            <span className="flex-1 truncate">
              {p.name}
              {!p.profile && !p.isBot && (
                <span className="ml-1 text-xs text-muted-foreground">guest</span>
              )}
              {p.isBot && <Bot className="inline size-3.5 ml-1" aria-label="demo bot" />}
            </span>
            {started && (
              <span className="shrink-0 font-display text-primary tabular-nums">{p.score}</span>
            )}
            {!p.isBot && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Make a rejoin link for ${p.name}`}
                title="Rejoin link (new phone)"
                onClick={() => setRelink({ id: p.id, name: p.name })}
              >
                <KeyRound />
              </Button>
            )}
            {state.room.status !== 'playing' && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove ${p.name}`}
                title="Remove player"
                onClick={() => setRemove({ id: p.id, name: p.name })}
              >
                <UserX />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Dialog open={!!link} onOpenChange={(o) => !o && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejoin link for {link?.name}</DialogTitle>
            <DialogDescription>
              Scan or open this on their new device. It replaces their old link, so only the new
              device stays signed in.
            </DialogDescription>
          </DialogHeader>
          {link && (
            <div className="flex flex-col items-center gap-3">
              <QrCode value={link.url} size={200} label={`Rejoin QR code for ${link.name}`} />
              <Button
                variant="outline"
                onClick={() =>
                  navigator.clipboard?.writeText(link.url).then(() => toast.success('Copied'))
                }
              >
                <Copy aria-hidden /> Copy link
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!relink} onOpenChange={(o) => !o && setRelink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make a new rejoin link for {relink?.name}?</DialogTitle>
            <DialogDescription>
              This signs {relink?.name} out on the phone they’re using now. Send them the new link
              to get back in with their score.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRelink(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!relink) return
                const target = relink
                setRelink(null)
                const r = await run<{ playerToken: string }>({
                  action: 'rejoinLink',
                  playerId: target.id,
                })
                if (r)
                  setLink({
                    name: target.name,
                    url: `${window.location.origin}/play/${code}#rejoin=${r.playerToken}`,
                  })
              }}
            >
              <KeyRound aria-hidden /> Make link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!remove} onOpenChange={(o) => !o && setRemove(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {remove?.name}?</DialogTitle>
            <DialogDescription>
              Their answers, votes and points are removed from this game. Their portrait is freed
              up, so they (or someone else) can claim it again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemove(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (remove)
                  await run(
                    { action: 'removePlayer', playerId: remove.id },
                    `${remove.name} removed`,
                  )
                setRemove(null)
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function RoomTab({ code, token }: { code: string; token: string | null }) {
  const origin = useOrigin()
  const url = origin ? joinUrl(code) : `/play/${code}`
  const recovery = `${origin}/host/${code}#host=${token ?? ''}`
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card-panel p-5 flex flex-col items-center gap-3 text-center">
        <PageCast size="pair" who="Jamie" story="snow" loop />
        <h2 className="font-display text-primary text-xl">Players join here</h2>
        <QrCode value={url} size={220} label={`QR code to join room ${code}`} />
        <p className="font-display text-4xl tracking-[0.2em] text-primary">{code}</p>
        <p className="text-sm break-all">{url}</p>
      </div>
      <div className="space-y-4">
        <div className="card-panel p-5 space-y-2">
          <h2 className="font-display text-primary text-xl">TV display</h2>
          <p className="text-sm text-muted-foreground">
            Open on the TV (or drag the window to it). It never shows answers before the reveal.
          </p>
          <Button asChild variant="secondary">
            <a href={`/tv/${code}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden /> {origin}/tv/{code}
            </a>
          </Button>
        </div>
        <div className="card-panel p-5 space-y-2">
          <h2 className="font-display text-primary text-xl flex items-center gap-2">
            <KeyRound aria-hidden /> Host recovery link
          </h2>
          <p className="text-sm text-muted-foreground">
            Secret! Anyone with this link can control the game. Save it somewhere private (e.g.
            email it to yourself) in case this browser closes. Never show it on the TV.
          </p>
          <Button
            variant="outline"
            onClick={() =>
              navigator.clipboard?.writeText(recovery).then(() => toast.success('Host link copied'))
            }
          >
            <Copy aria-hidden /> Copy host recovery link
          </Button>
        </div>
      </div>
    </div>
  )
}

// ---------------- Bank ----------------

type Draft = Omit<BankQuestion, 'id' | 'sortOrder' | 'used'>
const emptyDraft: Draft = {
  category: 'Weird Words',
  prompt: '',
  answer: '',
  sourceNote: '',
  verified: false,
}

const modes = { random: 'Random', selected: 'Host Selected', choice: 'Host’s Choice' }
type Plan = HostState['host']['plan']
function BankTab({
  code,
  token,
  state,
  refresh,
  back,
}: {
  code: string
  token: string | null
  state: HostState
  refresh: () => Promise<void>
  back: () => void
}) {
  const plan = state.host.plan
  const lobby = state.room.status === 'lobby'
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [stars, setStars] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selectedOnly, setSelectedOnly] = useState(false)
  async function change(patch: Partial<Plan>) {
    if (saving) return
    setSaving(true)
    try {
      await api('/api/room/' + code + '/host', {
        method: 'POST',
        hostToken: token,
        body: { action: 'plan', ...plan, ...patch },
      })
      await refresh()
      if (patch.next && !patch.mode) {
        back()
        window.scrollTo(0, 0)
      }
    } catch (e) {
      toast.error((e as Error).message)
      await refresh()
    } finally {
      setSaving(false)
    }
  }
  function move(i: number, by: number) {
    const queue = plan.queue.slice()
    queue.splice(i + by, 0, queue.splice(i, 1)[0])
    change({ queue })
  }
  function toggle(ids: string[], id: string) {
    return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
  }
  const [items, setItems] = useState<BankQuestion[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null)
  const [onlyUnverified, setOnlyUnverified] = useState(false)
  const [toDelete, setToDelete] = useState<BankQuestion | null>(null)

  const load = useCallback(async () => {
    try {
      setItems(await api<BankQuestion[]>(`/api/room/${code}/bank`, { hostToken: token }))
      setErr(null)
    } catch (e) {
      setErr((e as Error).message)
    }
  }, [code, token])
  useEffect(() => {
    let stale = false
    api<BankQuestion[]>(`/api/room/${code}/bank`, { hostToken: token }).then(
      (rows) => {
        if (stale) return
        setItems(rows)
        setErr(null)
      },
      (e) => {
        if (!stale) setErr((e as Error).message)
      },
    )
    return () => {
      stale = true
    }
  }, [code, token])

  const grouped = useMemo(() => {
    const m = new Map<Category, BankQuestion[]>()
    for (const c of CATEGORIES) m.set(c, [])
    for (const q of items ?? []) {
      if (category && category !== q.category) continue
      if (stars && !plan.favorites.includes(q.id)) continue
      if (selectedOnly && plan.mode === 'selected' && !plan.queue.includes(q.id)) continue
      if (
        search.trim() &&
        !(q.prompt + ' ' + q.answer).toLowerCase().includes(search.trim().toLowerCase())
      )
        continue
      if (onlyUnverified && q.verified) continue
      m.get(q.category)?.push(q)
    }
    return m
  }, [items, onlyUnverified, category, stars, search, selectedOnly, plan])

  async function save() {
    if (!editing) return
    try {
      if (editing.id) {
        await api(`/api/room/${code}/bank?id=${editing.id}`, {
          method: 'PUT',
          body: editing.draft,
          hostToken: token,
        })
      } else {
        await api(`/api/room/${code}/bank`, {
          method: 'POST',
          body: editing.draft,
          hostToken: token,
        })
      }
      toast.success('Question saved')
      setEditing(null)
      load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function toggleVerified(q: BankQuestion, verified: boolean) {
    try {
      await api(`/api/room/${code}/bank?id=${q.id}`, {
        method: 'PUT',
        body: {
          category: q.category,
          prompt: q.prompt,
          answer: q.answer,
          sourceNote: q.sourceNote,
          verified,
        },
        hostToken: token,
      })
      load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const fileRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)

  function exportBank() {
    if (!items) return
    const file = {
      app: 'wilder-christmas-balderdash',
      version: 1,
      room: code,
      exportedAt: new Date().toISOString(),
      questions: items.map(({ category, prompt, answer, sourceNote, verified }) => ({
        category,
        prompt,
        answer,
        sourceNote,
        verified,
      })),
    }
    saveFile(`wilderdash-questions-${code}.json`, JSON.stringify(file, null, 2), 'application/json')
    toast.success(`Saved ${items.length} questions to a file`)
  }

  async function importFile(file: File) {
    setImporting(true)
    try {
      let questions: unknown
      try {
        const data = JSON.parse(await file.text())
        questions = Array.isArray(data) ? data : data?.questions
      } catch {
        throw new Error('That file isn’t a question export. Choose a .json file saved from Export.')
      }
      if (!Array.isArray(questions) || questions.length === 0)
        throw new Error('That file has no questions in it. Choose a file saved from Export.')
      const r = await api<{ added: number; updated: number; skipped: number }>(
        `/api/room/${code}/bank?import=1`,
        { method: 'POST', body: { questions }, hostToken: token },
      )
      toast.success(
        `Imported: ${r.added} added, ${r.updated} updated` +
          (r.skipped ? `, ${r.skipped} skipped (duplicates or bank full)` : ''),
      )
      load()
      refresh()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  if (err) return <p className="card-panel p-4 text-primary">{err}</p>
  if (!items)
    return <div className="card-panel h-64 animate-pulse motion-reduce:animate-none" aria-busy />

  return (
    <div className="space-y-5">
      <section className="marquee p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h2 className="font-display text-primary text-xl">Question mode</h2>
          <Button variant="outline" disabled={saving} onClick={back}>
            Return to game
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(modes) as Plan['mode'][]).map((mode) => (
            <Button
              key={mode}
              variant={mode === plan.mode ? 'default' : 'outline'}
              aria-pressed={mode === plan.mode}
              disabled={saving || !lobby}
              onClick={() => {
                if (mode !== plan.mode) change({ mode, next: null })
              }}
            >
              {modes[mode]}
            </Button>
          ))}
        </div>
        <p className="text-sm">
          {plan.mode === 'random'
            ? 'The game draws unused questions across all seven categories.'
            : plan.mode === 'choice'
              ? 'Pick the first question here. After each reveal, choose the next one from Game.'
              : 'Check up to 30 questions. Use the arrows to arrange them. The last round is worth double.'}{' '}
          {!lobby && 'Mode and order are locked during play.'}
        </p>
        {plan.mode === 'selected' && plan.queue.length > 0 && (
          <ol className="space-y-1 max-h-72 overflow-auto">
            {plan.queue.map((id, i) => (
              <li
                key={id}
                className="flex items-center gap-2 rounded bg-black/30 px-2 py-1 text-sm"
              >
                <strong className="text-primary">{i + 1}</strong>
                <span className="flex-1">{items.find((q) => q.id === id)?.prompt}</span>
                {lobby && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={saving || i === 0}
                      aria-label={'Move round ' + (i + 1) + ' up'}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={saving || i === plan.queue.length - 1}
                      aria-label={'Move round ' + (i + 1) + ' down'}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={saving}
                      aria-label={'Remove round ' + (i + 1)}
                      onClick={() => change({ queue: toggle(plan.queue, id) })}
                    >
                      <X />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      <div className="card-panel p-4 flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="font-display text-primary text-xl">Question bank (private to you)</h2>
          <p className="text-sm text-muted-foreground">
            {items.length} questions · {items.filter((q) => !q.verified).length} unverified. Check
            each fact against its source note, then flip “Verified”. Players and the TV never see
            this list.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Edits are saved in this room only. To use them in a new room, export them here and
            import the file there.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={exportBank}>
            <Download aria-hidden /> Export questions
          </Button>
          <Button variant="outline" disabled={importing} onClick={() => fileRef.current?.click()}>
            <Upload aria-hidden /> {importing ? 'Importing…' : 'Import questions'}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Choose a question export file"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importFile(f)
            }}
          />
          <div className="flex items-center gap-2">
            <Switch id="unv" checked={onlyUnverified} onCheckedChange={setOnlyUnverified} />
            <Label htmlFor="unv">Unverified only</Label>
          </div>
          <Button onClick={() => setEditing({ id: null, draft: { ...emptyDraft } })}>
            <Plus aria-hidden /> Add question
          </Button>
        </div>
      </div>

      <div className="sticky top-0 z-10 rounded-xl border border-border bg-background p-3 shadow-lg space-y-2">
        <div className="flex flex-wrap gap-2">
          <Input
            type="search"
            className="min-w-36 flex-1"
            placeholder="Search questions and answers"
            aria-label="Search questions and answers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter by category"
            className="rounded-md border bg-background text-sm px-2 h-9"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Button
            variant={stars ? 'default' : 'outline'}
            aria-pressed={stars}
            onClick={() => setStars(!stars)}
          >
            <Star /> Favorites ({plan.favorites.length})
          </Button>
        </div>
        <div className="flex flex-wrap gap-3 items-center text-sm" aria-live="polite">
          <span>{Array.from(grouped.values()).flat().length} results</span>
          {plan.mode === 'selected' && (
            <label className="text-primary font-semibold">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
              />{' '}
              Show selected ({plan.queue.length}/30)
            </label>
          )}
          <span className="text-muted-foreground">{saving ? 'Saving…' : 'Saved in this room'}</span>
          <button className="ml-auto underline" onClick={() => window.scrollTo(0, 0)}>
            Back to top
          </button>
        </div>
      </div>
      {CATEGORIES.map((cat) => {
        const list = grouped.get(cat) ?? []
        if (!list.length) return null
        return (
          <section key={cat} aria-label={cat}>
            <h3 className="font-display text-lg text-primary mb-2">
              {cat} <span className="text-sm text-muted-foreground">({list.length})</span>
            </h3>
            {list.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No questions here.</p>
            ) : (
              <ul className="grid gap-2 md:grid-cols-2">
                {list.map((q) => (
                  <li key={q.id} className="card-panel p-3 space-y-1">
                    <div className="flex items-start gap-2">
                      {plan.mode === 'selected' && (
                        <input
                          className="size-5 mt-1 accent-amber-400"
                          type="checkbox"
                          aria-label={'Select ' + q.prompt}
                          checked={plan.queue.includes(q.id)}
                          disabled={
                            saving ||
                            !lobby ||
                            (!plan.queue.includes(q.id) && plan.queue.length >= 30)
                          }
                          onChange={() => change({ queue: toggle(plan.queue, q.id) })}
                        />
                      )}
                      <p className="flex-1 font-semibold">{q.prompt}</p>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={'Favorite ' + q.prompt}
                        aria-pressed={plan.favorites.includes(q.id)}
                        disabled={saving}
                        onClick={() => change({ favorites: toggle(plan.favorites, q.id) })}
                      >
                        <Star
                          className={
                            plan.favorites.includes(q.id) ? 'fill-primary text-primary' : ''
                          }
                        />
                      </Button>
                      {q.used && <span className="rounded bg-black/30 px-1.5 text-xs">played</span>}
                    </div>
                    <p className="text-sm">
                      <span className="text-muted-foreground">Answer:</span> {q.answer}
                    </p>
                    {plan.mode === 'choice' &&
                      !q.used &&
                      state.room.currentRound < state.room.totalRounds &&
                      state.room.status !== 'finished' && (
                        <Button
                          size="sm"
                          disabled={saving}
                          variant={plan.next === q.id ? 'secondary' : 'outline'}
                          onClick={() => change({ next: plan.next === q.id ? null : q.id })}
                        >
                          {plan.next === q.id
                            ? 'Unselect'
                            : 'Use for round ' + (state.room.currentRound + 1)}
                        </Button>
                      )}
                    {q.sourceNote && (
                      <p className="text-xs text-muted-foreground">Source: {q.sourceNote}</p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <Switch
                        id={`v-${q.id}`}
                        checked={q.verified}
                        onCheckedChange={(v) => toggleVerified(q, v)}
                      />
                      <Label
                        htmlFor={`v-${q.id}`}
                        className={cn('text-xs', q.verified ? 'text-accent' : 'text-primary')}
                      >
                        {q.verified ? 'Verified' : 'Needs checking'}
                      </Label>
                      <span className="flex-1" />
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Edit ${q.prompt}`}
                        onClick={() =>
                          setEditing({
                            id: q.id,
                            draft: {
                              category: q.category,
                              prompt: q.prompt,
                              answer: q.answer,
                              sourceNote: q.sourceNote,
                              verified: q.verified,
                            },
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Delete ${q.prompt}`}
                        onClick={() => setToDelete(q)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Edit question' : 'New question'}</DialogTitle>
            <DialogDescription>
              Write the real answer the way a player might phrase it.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="q-cat">Category</Label>
                <Select
                  value={editing.draft.category}
                  onValueChange={(v) =>
                    setEditing({ ...editing, draft: { ...editing.draft, category: v as Category } })
                  }
                >
                  <SelectTrigger id="q-cat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.filter(
                      (c) => c !== 'Mystery Movie Posters' || editing.draft.category === c,
                    ).map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-prompt">Prompt shown to players</Label>
                <Input
                  id="q-prompt"
                  readOnly={editing.draft.category === 'Mystery Movie Posters'}
                  required
                  maxLength={200}
                  value={editing.draft.prompt}
                  onChange={(e) =>
                    setEditing({ ...editing, draft: { ...editing.draft, prompt: e.target.value } })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-answer">Real answer</Label>
                <Input
                  id="q-answer"
                  readOnly={editing.draft.category === 'Mystery Movie Posters'}
                  required
                  maxLength={200}
                  value={editing.draft.answer}
                  onChange={(e) =>
                    setEditing({ ...editing, draft: { ...editing.draft, answer: e.target.value } })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-src">Source note (for checking)</Label>
                <Textarea
                  id="q-src"
                  maxLength={600}
                  rows={3}
                  value={editing.draft.sourceNote}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      draft: { ...editing.draft, sourceNote: e.target.value },
                    })
                  }
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="q-ver"
                  checked={editing.draft.verified}
                  onCheckedChange={(v) =>
                    setEditing({ ...editing, draft: { ...editing.draft, verified: v } })
                  }
                />
                <Label htmlFor="q-ver">I’ve verified this fact</Label>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{toDelete?.prompt}”?</DialogTitle>
            <DialogDescription>
              Rounds already played keep their copy of this question.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!toDelete) return
                try {
                  await api(`/api/room/${code}/bank?id=${toDelete.id}`, {
                    method: 'DELETE',
                    hostToken: token,
                  })
                  toast.success('Deleted')
                  load()
                } catch (e) {
                  toast.error((e as Error).message)
                }
                setToDelete(null)
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
