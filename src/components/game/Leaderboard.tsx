import { rankPlayers } from '@/lib/game-logic'
import type { PublicPlayer } from '@/lib/types'
import { beatAt, cn } from '@/lib/utils'
import { Bot, Crown } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from './Avatar'

/**
 * How new points arrive on an animated board: the old scores hold while the results cards land, the
 * points count up, then everyone slides to their new place.
 */
type Step = 'held' | 'gain' | 'move' | 'rest'
const NEXT: Record<Step, { step: Step; ms: number } | null> = {
  held: { step: 'gain', ms: 1200 },
  gain: { step: 'move', ms: 1000 },
  move: { step: 'rest', ms: 1800 },
  rest: null,
}
const SLIDE_MS = 650
type Scores = Record<string, number>

function useNewPoints(players: PublicPlayer[], animate: boolean) {
  const scores: Scores = Object.fromEntries(players.map((p) => [p.id, p.score]))
  const key = players
    .map((p) => `${p.id}:${p.score}`)
    .sort()
    .join()
  const [board, setBoard] = useState({ key, scores, before: scores, step: 'rest' as Step })
  if (board.key !== key) {
    // Only for points won: someone joining, leaving or a new game just updates the board.
    const ids = Object.keys(scores)
    const won =
      ids.length === Object.keys(board.scores).length &&
      ids.every((id) => scores[id] >= (board.scores[id] ?? Infinity))
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const step: Step = animate && won && !still ? 'held' : 'rest'
    setBoard({ key, scores, before: board.scores, step })
  }
  useEffect(() => {
    const next = NEXT[board.step]
    if (!next) return
    const id = setTimeout(() => setBoard((b) => ({ ...b, step: next.step })), next.ms)
    return () => clearTimeout(id)
  }, [board.key, board.step])
  return board
}

function CountUp({ from, to }: { from: number; to: number }) {
  const [n, setN] = useState(from)
  useEffect(() => {
    if (n >= to) return
    const id = setTimeout(() => setN(n + 1), 700 / (to - from))
    return () => clearTimeout(id)
  }, [n, from, to])
  return n
}

export function Leaderboard({
  players,
  highlightId,
  large,
  title = 'Leaderboard',
  animate = false,
}: {
  players: PublicPlayer[]
  highlightId?: string | null
  large?: boolean
  title?: string
  /** Count new points up and slide people to their new places (the TV). */
  animate?: boolean
}) {
  const { step, before } = useNewPoints(players, animate)
  const old = step === 'held' || step === 'gain'
  const ranked = rankPlayers(
    old ? players.map((p) => ({ ...p, score: before[p.id] ?? p.score })) : players,
  )
  const now = new Map(players.map((p) => [p.id, p.score]))
  const list = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const rows = Array.from(list.current?.children ?? []) as HTMLElement[]
    for (const row of rows) {
      const id = row.dataset.id!,
        from = tops.current.get(id)
      tops.current.set(id, row.offsetTop)
      if (step !== 'move' || from === undefined || from === row.offsetTop) continue
      row.animate?.(
        [{ transform: `translateY(${from - row.offsetTop}px)` }, { transform: 'none' }],
        { duration: SLIDE_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
      )
    }
  })
  return (
    <section aria-label={title} className="card-panel p-4">
      <h2 className={cn('font-display text-primary mb-3', large ? 'text-3xl' : 'text-lg')}>
        {title}
      </h2>
      {ranked.length === 0 ? (
        <p className="text-muted-foreground">No players yet.</p>
      ) : (
        <ol className="relative space-y-1.5" ref={list}>
          {ranked.map((p, i) => {
            const score = now.get(p.id) ?? p.score,
              was = before[p.id] ?? score
            const won = step === 'gain' || step === 'move' ? score - was : 0
            return (
              <li
                key={p.id}
                data-id={p.id}
                style={won > 0 ? { zIndex: 10 + ranked.length - i } : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-md px-3 py-1.5',
                  p.place === 1 && p.score > 0 ? 'bg-primary/20' : 'bg-black/15',
                  // Solid, and on top, while sliding past the others.
                  won > 0 && 'bg-[var(--green)]',
                  highlightId === p.id && 'ring-2 ring-primary',
                  large && 'text-2xl py-2.5',
                )}
              >
                <span className="w-7 font-display text-primary tabular-nums">{p.place}</span>
                <Avatar profile={p.profile} name={p.name} size={large ? 'md' : 'sm'} />
                <span className="flex-1 truncate font-medium">
                  {p.name}
                  {p.isBot && (
                    <Bot className="inline size-4 ml-1 opacity-70" aria-label="demo bot" />
                  )}
                  {!p.online && <span className="ml-2 text-xs text-muted-foreground">(away)</span>}
                </span>
                {p.place === 1 && p.score > 0 && !won && (
                  <Crown className="size-5 text-primary" aria-label="leader" />
                )}
                {won > 0 && (
                  <span
                    className="beat absolute right-12 rounded-full bg-primary px-3 font-display text-primary-foreground"
                    style={beatAt(i * 40)}
                    aria-hidden
                  >
                    +{won}
                  </span>
                )}
                <span className="font-display tabular-nums">
                  {step === 'gain' && won > 0 ? <CountUp from={was} to={score} /> : p.score}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
