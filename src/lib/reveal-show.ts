import { useEffect, useMemo, useState } from 'react'
import type { PublicRound } from './types'

/**
 * The staged "big reveal": once a round is revealed, the TV walks through the bluffs one at a
 * time (who wrote it, who fell for it), then shows the real answer, then the full results.
 *
 * Every screen works out the current step from the moment the round was revealed (the server's
 * `scored_at`) plus the clock offset from polling, so the TV, phones and host stay in step
 * without any new server state. Scoring is untouched: points are already in the ledger when the
 * show starts; screens just hold this round's points back until the show is over.
 */

export const REVEAL_TIMING = {
  introMs: 3000,
  unpickedMs: 5000,
  bluffMs: 5500,
  /** Faster bluffs when there are lots of them, so the show stays under a minute. */
  bluffManyMs: 4500,
  manyBluffs: 6,
  truthMs: 7000,
} as const

export interface RevealShowOption {
  id: string
  isTruth: boolean
  voterCount: number
}

export type RevealStep =
  | { kind: 'intro'; durationMs: number }
  /** Bluffs nobody picked, shown together so the show doesn't drag. */
  | { kind: 'unpicked'; optionIds: string[]; durationMs: number }
  | { kind: 'bluff'; optionId: string; durationMs: number }
  | { kind: 'truth'; optionId: string | null; durationMs: number }
  /** The full results board. Stays up until the host moves on. */
  | { kind: 'board'; durationMs: null }

/**
 * Build the show for a revealed round. Order: intro, bluffs nobody picked (together), then the
 * picked bluffs from fewest to most votes (ties keep ballot order), then the truth, then the board.
 */
export function buildRevealShow(options: readonly RevealShowOption[]): RevealStep[] {
  const steps: RevealStep[] = [{ kind: 'intro', durationMs: REVEAL_TIMING.introMs }]
  const bluffs = options.filter((o) => !o.isTruth)
  const unpicked = bluffs.filter((o) => o.voterCount === 0)
  const picked = bluffs
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => o.voterCount > 0)
    .sort((a, b) => a.o.voterCount - b.o.voterCount || a.i - b.i)
    .map(({ o }) => o)
  if (unpicked.length) {
    steps.push({
      kind: 'unpicked',
      optionIds: unpicked.map((o) => o.id),
      durationMs: REVEAL_TIMING.unpickedMs,
    })
  }
  const bluffMs =
    picked.length > REVEAL_TIMING.manyBluffs ? REVEAL_TIMING.bluffManyMs : REVEAL_TIMING.bluffMs
  for (const o of picked) steps.push({ kind: 'bluff', optionId: o.id, durationMs: bluffMs })
  steps.push({
    kind: 'truth',
    optionId: options.find((o) => o.isTruth)?.id ?? null,
    durationMs: REVEAL_TIMING.truthMs,
  })
  steps.push({ kind: 'board', durationMs: null })
  return steps
}

/** Total length of the show before the board appears. */
export function revealShowLengthMs(steps: readonly RevealStep[]): number {
  return steps.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
}

export interface RevealPosition {
  index: number
  step: RevealStep
  /** Time left on this step; null on the board. */
  stepLeftMs: number | null
  /** Time left until the board; 0 once it is up. */
  totalLeftMs: number
  done: boolean
}

/** Which step is showing `elapsedMs` after the reveal started. Negative elapsed = first step. */
export function revealPositionAt(steps: readonly RevealStep[], elapsedMs: number): RevealPosition {
  const total = revealShowLengthMs(steps)
  let t = Math.max(0, elapsedMs)
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]
    if (s.durationMs == null) break
    if (t < s.durationMs) {
      return {
        index: i,
        step: s,
        stepLeftMs: s.durationMs - t,
        totalLeftMs: total - Math.max(0, elapsedMs),
        done: false,
      }
    }
    t -= s.durationMs
  }
  const last = steps.length - 1
  return { index: last, step: steps[last], stepLeftMs: null, totalLeftMs: 0, done: true }
}

/** Progress label for phones and the host, e.g. "Bluff 2 of 4" or "The truth". */
export function revealStepLabel(steps: readonly RevealStep[], index: number): string {
  const step = steps[index]
  if (!step) return ''
  const bluffSteps = steps.filter((s) => s.kind === 'bluff')
  switch (step.kind) {
    case 'intro':
      return 'Who got fooled?'
    case 'unpicked':
      return 'Bluffs nobody picked'
    case 'bluff':
      return `Bluff ${bluffSteps.indexOf(step) + 1} of ${bluffSteps.length}`
    case 'truth':
      return 'The truth'
    case 'board':
      return 'Results'
  }
}

/**
 * Scores as they were before this round: during the show, leaderboards subtract this round's
 * points so the totals don't give the answer away.
 */
export function scoresBeforeRound<T extends { id: string; score: number }>(
  players: readonly T[],
  awards: readonly { playerId: string; points: number }[],
): T[] {
  const pts = new Map<string, number>()
  for (const a of awards) pts.set(a.playerId, (pts.get(a.playerId) ?? 0) + a.points)
  return players.map((p) => (pts.has(p.id) ? { ...p, score: p.score - pts.get(p.id)! } : p))
}

/**
 * In a movie poster round the revealed prompt and poster are the answer itself, so the round
 * header hides them until the show is over. Other rounds are returned unchanged.
 */
export function headerDuringShow(round: PublicRound, showing: boolean): PublicRound {
  if (!showing || !round.poster) return round
  return { ...round, prompt: 'Mystery Movie', question: '', poster: undefined }
}

export interface RevealShowState extends RevealPosition {
  steps: RevealStep[]
}

/**
 * Where the staged reveal is right now on this device, ticking locally between polls.
 * Returns null outside the reveal phase. A reveal with no start time shows the board.
 */
export function useRevealShow(
  round: PublicRound | null | undefined,
  clockOffset: number,
): RevealShowState | null {
  const reveal = round?.phase === 'reveal' ? round.reveal : null
  const options = reveal?.options
  const steps = useMemo(
    () =>
      options
        ? buildRevealShow(
            options.map((o) => ({ id: o.id, isTruth: o.isTruth, voterCount: o.voterTags.length })),
          )
        : null,
    [options],
  )
  const startedAt = reveal?.startedAt ? new Date(reveal.startedAt).getTime() : null
  const [now, setNow] = useState(() => Date.now())
  const total = steps ? revealShowLengthMs(steps) : 0
  const finished = startedAt == null || now + clockOffset - startedAt >= total
  useEffect(() => {
    if (!steps || finished) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [steps, finished])
  if (!steps) return null
  const elapsed = startedAt == null ? Infinity : now + clockOffset - startedAt
  return { steps, ...revealPositionAt(steps, elapsed) }
}
