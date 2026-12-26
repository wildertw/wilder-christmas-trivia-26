import { useEffect, useMemo, useState } from 'react'
import type { PlayerTag, PublicRound } from './types'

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

/**
 * Beats inside a step, in ms from its start. The TV's cards use them as animation delays. A picked
 * bluff and the truth open the same way, so nothing says which is which until the stamp or the flip.
 */
export const REVEAL_BEATS = {
  pickersMs: 500,
  /** The red BLUFF! stamp, or the truth card turning over. */
  verdictMs: 1700,
  authorsMs: 2500,
  spottedMs: 2500,
  /** Phones show each player's own result, safely after the TV's truth card has turned over. */
  phoneMs: 3000,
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

/** True once the TV has shown the real answer, so phones can show their player's result. */
export function truthIsOut({ step, stepLeftMs, done }: RevealPosition): boolean {
  if (done) return true
  return step.kind === 'truth' && step.durationMs - (stepLeftMs ?? 0) >= REVEAL_BEATS.phoneMs
}

/**
 * Progress label for phones and the host, e.g. "Answer 2 of 4". It never says whether that answer
 * is a bluff or the truth: phones would give it away before the TV does.
 */
export function revealStepLabel(steps: readonly RevealStep[], index: number): string {
  const step = steps[index]
  if (!step) return ''
  const answers = steps.filter((s) => s.kind === 'bluff' || s.kind === 'truth')
  switch (step.kind) {
    case 'intro':
      return 'Who got fooled?'
    case 'unpicked':
      return 'Bluffs nobody picked'
    case 'bluff':
    case 'truth':
      return `Answer ${answers.indexOf(step) + 1} of ${answers.length}`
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

/** How the round went for one player, for their phone. */
export function verdictFor(
  reveal: Pick<NonNullable<PublicRound['reveal']>, 'options' | 'correctTags' | 'awards'>,
  playerId: string,
): { title: string; detail: string; points: number } {
  const isMe = (t: PlayerTag) => t.id === playerId
  const points = reveal.awards
    .filter((a) => a.playerId === playerId)
    .reduce((sum, a) => sum + a.points, 0)
  const fooled = reveal.options
    .filter((o) => !o.isTruth && o.authorTags.some(isMe))
    .reduce((sum, o) => sum + o.voterTags.length, 0)
  const pick = reveal.options.find((o) => o.voterTags.some(isMe))
  const knew = reveal.correctTags.some(isMe)
  if (knew || pick?.isTruth) {
    return {
      title: knew ? 'You knew it!' : 'You spotted it!',
      detail: fooled ? `And your bluff fooled ${fooled}!` : 'Nothing gets past you.',
      points,
    }
  }
  const authors = pick?.authorTags.map((t) => t.name).join(' & ')
  if (fooled) {
    const detail = pick ? `But ${authors || 'someone'} got you too.` : 'Sneaky.'
    return { title: `You fooled ${fooled}!`, detail, points }
  }
  if (pick) {
    const detail = `${authors || 'Someone'} got you with that one.`
    return { title: 'They got you!', detail, points }
  }
  return { title: 'No luck this time', detail: 'Bluff harder next round!', points }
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
  const elapsed = startedAt == null ? Infinity : now + clockOffset - startedAt
  // Once the board is up it stays up: a poll can nudge the clock back past the end of the show.
  const [boardUpFor, setBoardUpFor] = useState<number | null>(null)
  const finished = elapsed >= total || boardUpFor === startedAt
  if (steps && finished && boardUpFor !== startedAt) setBoardUpFor(startedAt)
  useEffect(() => {
    if (!steps || finished) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [steps, finished])
  if (!steps) return null
  return { steps, ...revealPositionAt(steps, finished ? Infinity : elapsed) }
}
