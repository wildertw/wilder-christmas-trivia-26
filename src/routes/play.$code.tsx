import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, Lock, PartyPopper, Tv } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, PlayerColorsProvider, usePlayerCard } from '@/components/game/Avatar'
import { Countdown } from '@/components/game/Countdown'
import { GameRecap } from '@/components/game/GameRecap'
import { Leaderboard } from '@/components/game/Leaderboard'
import { Loading } from '@/components/game/Loading'
import { RevealBoard } from '@/components/game/RevealBoard'
import { RoundHeader } from '@/components/game/RoundHeader'
import { DemoBanner } from '@/components/game/ShowTitle'
import { api, ApiError, consumeHashParam, tokens, useRoomPoll } from '@/lib/api'
import { useLateAnswer, type Draft } from '@/lib/late-answer'
import { ballotLetter, rankPlayers } from '@/lib/game-logic'
import {
  revealStepLabel,
  truthIsOut,
  useRevealShow,
  verdictFor,
  type RevealShowState,
} from '@/lib/reveal-show'
import type { GameState } from '@/lib/types'
import { beatAt, cn } from '@/lib/utils'

export const Route = createFileRoute('/play/$code')({
  head: () => ({ meta: [{ title: 'Play | Wilderdash' }] }),
  component: PlayPage,
})

function PlayPage() {
  const { code: rawCode } = Route.useParams()
  const code = rawCode.toUpperCase()
  const [token, setToken] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const rejoin = consumeHashParam('rejoin')
    if (rejoin) tokens.setPlayer(code, rejoin)
    // One-time client-only read after hydration (localStorage + URL hash, see AGENTS.md).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(tokens.getPlayer(code))
    setReady(true)
  }, [code])

  const { state, error, refresh, clockOffset } = useRoomPoll<GameState>(
    ready ? `/api/room/${code}/state` : null,
    { playerToken: token },
  )
  // Phones follow the TV's staged reveal: no spoilers until the truth is out.
  const show = useRevealShow(state?.round, clockOffset)
  const showing = !!show && !show.done && state?.room.status === 'playing'

  // Token no longer valid (removed by host, or new game): forget it.
  useEffect(() => {
    if (state?.tokenRejected && token) {
      tokens.setPlayer(code, null)
      // Stop sending a token the server rejected; it can only be cleared after a poll.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToken(null)
    }
  }, [state, token, code])

  if (error?.status === 404) {
    return (
      <Shell>
        <div className="card-panel p-6 text-center space-y-4">
          <p className="text-xl font-display text-primary">Room {code} not found</p>
          <p className="text-muted-foreground">Check the code on the TV and try again.</p>
          <Button asChild>
            <Link to="/">Back to start</Link>
          </Button>
        </div>
      </Shell>
    )
  }

  if (!state) {
    return (
      <Shell>
        <Loading />
      </Shell>
    )
  }

  if (!state.me) {
    return (
      <Shell demo={state.room.demo}>
        <JoinForm
          code={code}
          state={state}
          refresh={refresh}
          onJoined={(t) => {
            tokens.setPlayer(code, t)
            setToken(t)
            setTimeout(refresh, 50)
          }}
        />
      </Shell>
    )
  }

  return (
    <PlayerColorsProvider players={state.players}>
      <Shell
        demo={state.room.demo}
        me={state.me.name}
        score={
          showing && !truthIsOut(show)
            ? state.me.score -
              (state.round?.reveal?.awards.find((a) => a.playerId === state.me?.id)?.points ?? 0)
            : state.me.score
        }
      >
        {error && error.status === 0 && (
          <p role="status" className="mb-3 rounded bg-secondary px-3 py-2 text-sm">
            {error.message}
          </p>
        )}
        <PlayerGame
          state={state}
          code={code}
          token={token}
          refresh={refresh}
          clockOffset={clockOffset}
          show={showing ? show : null}
        />
      </Shell>
    </PlayerColorsProvider>
  )
}

function Shell({
  children,
  demo,
  me,
  score,
}: {
  children: React.ReactNode
  demo?: boolean
  me?: string
  score?: number
}) {
  return (
    <div className="min-h-svh flex flex-col">
      {demo && <DemoBanner />}
      <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/50 bg-black/20">
        <Link to="/" className="font-display gold-text text-lg leading-tight whitespace-nowrap">
          Wilderdash
        </Link>
        {me && (
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0 text-right text-sm">
              <p className="font-semibold truncate max-w-[9rem]">{me}</p>
              <p className="font-display text-primary whitespace-nowrap">{score} pts</p>
            </div>
            <Avatar name={me} size="md" />
          </div>
        )}
      </header>
      <main className="flex-1 mx-auto w-full max-w-lg px-4 py-5">{children}</main>
    </div>
  )
}

function JoinForm({
  code,
  state,
  refresh,
  onJoined,
}: {
  code: string
  state: GameState
  refresh: () => Promise<void>
  onJoined: (token: string) => void
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function join(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setErr('Please enter your name.')
    setErr(null)
    setBusy(true)
    try {
      const r = await api<{ playerToken: string }>(`/api/room/${code}/join`, {
        method: 'POST',
        body: { name },
      })
      onJoined(r.playerToken)
    } catch (e2) {
      setErr((e2 as Error).message)
      refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={join} className="marquee p-6 space-y-4" noValidate>
      <div>
        <h1 className="font-display text-2xl text-primary">Who’s playing? · {code}</h1>
        <p className="mt-1 text-muted-foreground text-sm">
          No account needed. This phone remembers you, so you can rejoin if the screen locks.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Your name</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          autoComplete="nickname"
          autoCapitalize="words"
          enterKeyHint="go"
          aria-invalid={!!err}
          aria-describedby={err ? 'name-err' : undefined}
          className="h-14 text-xl bg-black/25"
        />
        {err && (
          <p id="name-err" role="alert" className="text-sm text-primary">
            {err}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={busy} className="w-full h-12 font-display text-lg">
        {busy ? 'Joining…' : 'Let me play'}
      </Button>
      {state.players.length > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          Already in: {state.players.map((p) => p.name).join(', ')}
        </p>
      )}
    </form>
  )
}

function PlayerGame({
  state,
  code,
  token,
  refresh,
  clockOffset,
  show,
}: {
  state: GameState
  code: string
  token: string | null
  refresh: () => Promise<void>
  clockOffset: number
  /** The TV's staged reveal while it is still running; null once the results are up. */
  show: RevealShowState | null
}) {
  const { room, round, me } = state
  const card = usePlayerCard()
  const keepDraft = useLateAnswer({ code, token, round, clockOffset, refresh })
  if (!me) return null

  if (room.status === 'lobby' || !round) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl p-6 text-center" style={card(me.name)}>
          <Avatar name={me.name} size="xl" />
          <p className="mt-3 font-display text-xl">You’re in, {me.name}!</p>
          <p>This is your color. Watch the TV — the host will start soon.</p>
        </div>
        <Leaderboard
          players={state.players}
          highlightId={me.id}
          title={`Players (${state.players.length})`}
        />
      </div>
    )
  }

  if (room.status === 'finished') {
    const ranked = rankPlayers(state.players)
    const mine = ranked.find((p) => p.id === me.id)
    const top = ranked.filter((p) => p.place === 1)
    return (
      <div className="space-y-4">
        <div className="marquee p-6 text-center pop-in">
          <PartyPopper className="mx-auto size-10 text-primary" aria-hidden />
          <p className="font-display text-2xl text-primary mt-2">
            {top.map((t) => t.name).join(' & ')} {top.length > 1 ? 'tie' : 'wins'}!
          </p>
          <p className="mt-1">
            You finished <strong>#{mine?.place}</strong> with <strong>{me.score}</strong> points.
          </p>
        </div>
        <Leaderboard players={state.players} highlightId={me.id} title="Final standings" />
        <GameRecap code={code} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <RoundHeader round={round} totalRounds={room.totalRounds} />
      <div className="flex justify-center">
        <Countdown
          endsAt={round.endsAt}
          pausedRemainingMs={round.pausedRemainingMs}
          clockOffset={clockOffset}
        />
      </div>
      {round.phase === 'bluff' && (
        <BluffForm
          movie={!!round.poster}
          key={round.number}
          code={code}
          token={token}
          submitted={me.submission}
          refresh={refresh}
          keepDraft={keepDraft}
        />
      )}
      {round.phase === 'review' && (
        <Waiting
          title="Answers are in!"
          body="The host is checking for anyone who got it right. Voting opens in a moment."
          extra={
            me.submission ? `Your answer: “${me.submission}”` : 'You didn’t answer this round.'
          }
        />
      )}
      {(round.phase === 'read' || round.phase === 'vote') && (
        <VotePanel state={state} code={code} token={token} refresh={refresh} />
      )}
      {round.phase === 'reveal' && (
        <div className="space-y-4">
          {show && !truthIsOut(show) ? (
            <div className="marquee p-6 text-center space-y-2" role="status">
              <Tv className="mx-auto size-10 text-primary" aria-hidden />
              <p className="font-display text-2xl text-primary">Eyes on the TV!</p>
              <p className="text-lg">{revealStepLabel(show.steps, show.index)}</p>
              <p className="text-sm text-muted-foreground">
                Your points show up here once the real answer is out.
              </p>
            </div>
          ) : (
            <MyRoundResult state={state} />
          )}
          {/* The full board waits for the TV's, but the result above stays put. */}
          {!show && (
            <>
              <RevealBoard round={round} />
              <p className="text-center text-sm text-muted-foreground">
                Next round starts when the host is ready.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Waiting({ title, body, extra }: { title: string; body: string; extra?: string }) {
  return (
    <div className="card-panel p-6 text-center space-y-2" role="status">
      <p className="font-display text-xl text-primary">{title}</p>
      <p className="text-muted-foreground">{body}</p>
      {extra && <p className="text-sm italic">{extra}</p>}
    </div>
  )
}

function BluffForm({
  movie,
  code,
  token,
  submitted,
  refresh,
  keepDraft,
}: {
  /** Told what is typed but not sent, so it can go in by itself when time runs out. */
  keepDraft: (draft: Draft | null) => void
  code: string
  token: string | null
  movie: boolean
  submitted: string | null
  refresh: () => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(!submitted)
  const [busy, setBusy] = useState(false)
  // A first answer only: an answer already sent stands until a changed one is sent too.
  function type(next: Draft) {
    setTitle(next.title)
    setText(next.text)
    if (!submitted) keepDraft(next)
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) {
      toast.error('Write an answer first.')
      return
    }
    setBusy(true)
    try {
      await api(`/api/room/${code}/submit`, {
        method: 'POST',
        body: movie ? { title, text } : { text },
        playerToken: token,
      })
      keepDraft(null)
      toast.success('Answer locked in.')
      // Fetch it back first, or the empty form shows again for a moment.
      await refresh()
      setEditing(false)
    } catch (err) {
      // Closed a moment too soon: the draft is on its way in by itself and reports back.
      const closing = err instanceof ApiError && err.status === 409 && !submitted
      if (!closing) toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (submitted && !editing) {
    return (
      <div className="card-panel p-5 space-y-3 text-center" role="status">
        <Check className="mx-auto size-8 text-primary" aria-hidden />
        <p className="font-display text-primary">Answer submitted</p>
        <p className="answer-card p-3 font-semibold">{submitted}</p>
        <p className="text-sm text-muted-foreground">
          You can change it until time runs out or everyone is in.
        </p>
        <Button
          variant="outline"
          onClick={() => {
            const split = movie ? submitted.indexOf(' — ') : -1
            setTitle(split < 0 ? '' : submitted.slice(0, split))
            setText(split < 0 ? submitted : submitted.slice(split + 3))
            setEditing(true)
          }}
        >
          Change my answer
        </Button>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="marquee p-5 space-y-3">
      {movie && (
        <>
          <Label htmlFor="movie-title">Movie title</Label>
          <Input
            id="movie-title"
            required
            maxLength={60}
            value={title}
            onChange={(e) => type({ title: e.target.value, text })}
          />
        </>
      )}
      <Label htmlFor="bluff" className="text-base">
        {movie
          ? 'Basic storyline'
          : 'Write the real answer — or a bluff convincing enough to fool everyone.'}
      </Label>
      <Textarea
        id="bluff"
        value={text}
        onChange={(e) => type({ title, text: e.target.value })}
        maxLength={140}
        rows={3}
        className="text-lg bg-black/25"
        placeholder="Sounds true, isn’t…"
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{movie ? 'Get both right for +3.' : 'Get it exactly right for +3.'}</span>
        <span>{text.length}/140</span>
      </div>
      <Button type="submit" size="lg" disabled={busy} className="w-full h-12 font-display text-lg">
        {busy ? 'Sending…' : 'Submit answer'}
      </Button>
    </form>
  )
}

function VotePanel({
  state,
  code,
  token,
  refresh,
}: {
  state: GameState
  code: string
  token: string | null
  refresh: () => Promise<void>
}) {
  const [busy, setBusy] = useState<string | null>(null)
  // A tap only picks a letter; the vote is sent when the player confirms, so a slip can be fixed.
  const [picked, setPicked] = useState<{ round: number; id: string } | null>(null)
  const me = state.me!
  const round = state.round!
  const readOnly = round.phase !== 'vote'
  const ballot = round.ballot ?? []
  const pickedIndex =
    picked && picked.round === round.number ? ballot.findIndex((o) => o.id === picked.id) : -1
  const votedIndex = me.votedOptionId ? ballot.findIndex((o) => o.id === me.votedOptionId) : -1
  if (me.isCorrect && !readOnly) {
    return (
      <Waiting
        title="You knew it! +3 points"
        body="Since you found the real answer, you sit out this vote. Enjoy watching everyone squirm."
      />
    )
  }
  async function vote(optionId: string) {
    if (readOnly) return
    setBusy(optionId)
    try {
      await api(`/api/room/${code}/vote`, {
        method: 'POST',
        body: { optionId },
        playerToken: token,
      })
      toast.success('Vote locked in!')
      // Hold the pick on screen until the vote comes back, or it looks undone for a moment.
      await refresh()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="space-y-3">
      {readOnly ? (
        <div className="card-panel p-4 text-center" role="status">
          <p className="font-display text-lg text-primary">Read the answers</p>
          <p className="text-sm text-muted-foreground">
            {me.isCorrect
              ? 'You knew it! +3 points — you’ll sit out the vote.'
              : 'Voting opens when the host says go. Same letters as the TV.'}
          </p>
        </div>
      ) : (
        <p className="text-center font-medium" role="status">
          {votedIndex >= 0 ? (
            <>
              Your vote is locked in:{' '}
              <span className="font-display text-primary">{ballotLetter(votedIndex)}</span>{' '}
              <span className="font-semibold">“{ballot[votedIndex].text}”</span>
            </>
          ) : (
            'Which one is the truth? Tap a letter, then lock it in.'
          )}
        </p>
      )}
      <ul className="space-y-2.5">
        {ballot.map((o, i) => {
          const own = me.ownOptionIds.includes(o.id)
          const chosen = me.votedOptionId === o.id
          const selected = !me.votedOptionId && i === pickedIndex
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={readOnly || own || !!me.votedOptionId || !!busy}
                aria-disabled={readOnly || own || undefined}
                onClick={() => setPicked({ round: round.number, id: o.id })}
                aria-pressed={chosen || selected}
                className={cn(
                  'w-full text-left rounded-lg border-2 p-4 transition-colors motion-reduce:transition-none flex gap-3 items-start',
                  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
                  chosen
                    ? 'border-primary bg-primary text-primary-foreground'
                    : selected
                      ? 'border-primary bg-primary/20 ring-2 ring-primary'
                      : own
                        ? 'border-dashed border-border bg-black/20 opacity-70'
                        : readOnly
                          ? 'border-border bg-card cursor-default'
                          : 'border-border bg-card hover:bg-accent/30 active:scale-[0.99]',
                  me.votedOptionId && !chosen && 'opacity-50',
                )}
              >
                <span className="font-display text-xl w-7 shrink-0">{ballotLetter(i)}</span>
                <span className="flex-1 text-lg">
                  {o.text}
                  {own && (
                    <span className="block text-xs mt-1">
                      <Lock className="inline size-3" aria-hidden /> Your answer — can’t vote for it
                    </span>
                  )}
                </span>
                {chosen && <Check aria-label="your vote" />}
              </button>
            </li>
          )
        })}
      </ul>
      {!readOnly && !me.votedOptionId && (
        <div className="sticky bottom-2 z-10 rounded-xl border border-border bg-background/95 p-3 shadow-lg shadow-black/40 backdrop-blur-sm">
          <Button
            size="lg"
            className="w-full font-display text-lg"
            disabled={pickedIndex < 0 || !!busy}
            onClick={() => pickedIndex >= 0 && vote(ballot[pickedIndex].id)}
          >
            {busy
              ? `Locking in ${ballotLetter(pickedIndex)}…`
              : pickedIndex >= 0
                ? `Lock in ${ballotLetter(pickedIndex)}`
                : 'Pick a letter first'}
          </Button>
          <p className="mt-1 text-center text-xs text-muted-foreground">
            You can change your pick until you lock it in. Votes can’t be changed after that.
          </p>
        </div>
      )}
    </div>
  )
}

function MyRoundResult({ state }: { state: GameState }) {
  const me = state.me!
  const round = state.round!
  const verdict = round.reveal && verdictFor(round.reveal, me.id)
  return (
    <div className="marquee p-4 text-center pop-in" role="status">
      {verdict && (
        <>
          <p className="font-display text-2xl text-primary">{verdict.title}</p>
          <p className="beat font-display text-4xl" style={beatAt(250)}>
            +{verdict.points}
          </p>
          <p className="text-sm">{verdict.detail}</p>
        </>
      )}
    </div>
  )
}
