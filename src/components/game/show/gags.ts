import type { Name } from './faces'
import { clamp, envelope, smooth, type Cue, type Move } from './moves'

/** Timing for the gags whose joke is all in the timing. Times are seconds into the scene. */

/** Jamie's snowball sails over Jimmy, who ducks. Jimmy's comes back and hits. */
const RETURNED = 4.11
export const SNOW = {
  hit: RETURNED + 0.42,
  /** Blobs of snow on a face: x, y and radius in the head's own units. */
  splat: [
    [-3, 2, 17],
    [12, 9, 11],
    [-16, 10, 9],
    [9, -9, 12],
    [-14, -8, 10],
    [1, 17, 9],
    [21, -1, 7],
    [-24, 0, 6],
    [-4, -18, 7],
    [20, 19, 4],
  ],
  /** `u`: how far from thrower (0) to target (1). `up`: height as a share of the thrower's. */
  over(t: number) {
    const u = (t - 1.59) / 0.67
    return u < 0 || u > 1.7 ? null : { u, up: 0.8 + 0.24 * Math.sin(u * 1.9) }
  },
  back(t: number) {
    const u = (t - RETURNED) / 0.42
    return u < 0 || u >= 1 ? null : { u, up: 0.8 + 0.05 * Math.sin(u * Math.PI) - 0.11 * u }
  },
}

/** Trey meets a glass wall. */
export const WALL = {
  hit: 1.4,
  lets: 2.35,
  at(t: number) {
    const run = clamp((t - 0.15) / (WALL.hit - 0.15))
    return {
      // Still speeding up when it happens: slowing down first would give it away.
      arrive: run * (0.5 + 0.5 * run),
      stuck: t < WALL.hit ? 0 : envelope(t, WALL.hit - 0.05, WALL.lets, 0.05),
      down: clamp((t - WALL.lets + 0.02) / 0.36) ** 2 * smooth((4.5 - t) / 0.45),
      wobble: t < WALL.hit ? 0 : Math.sin((t - WALL.hit) * 55) * Math.exp((WALL.hit - t) * 5),
    }
  },
}

/** In each family, the last one to notice that the music has stopped. */
type Straggler = 'Parker' | 'Christian'
export const straggles = (who: Name): who is Straggler => who === 'Parker' || who === 'Christian'

/** What everyone was up to when the music stopped, and how far into it they were. */
const POSES: Record<Exclude<Name, Straggler>, [Move, number]> = {
  Ashley: ['signature', 2.4],
  Trey: ['signature', 1.3],
  Harriett: ['signature', 1.68], // in mid-air
  Richard: ['oops', 1.1],
  Jamie: ['signature', 0.95],
  Jimmy: ['victory', 0.74], // in mid-air
  Ben: ['signature', 1.05],
  Autumn: ['signature', 1.6],
  AutumnDog: ['signature', 1.28],
  Heather: ['signature', 1.5],
  Steve: ['signature', 1.4],
}
const STOP = 0.6
const GO = 3.45
/** Everybody freezes but the straggler, who parties on, notices, and freezes just as they relax. */
export function caught(who: Name, t: number): { cue: Cue; still: boolean } {
  if (straggles(who)) {
    const at = Math.min(t, 2.45)
    // The move lets go when its time is nearly up.
    return {
      cue: { move: 'victory', t: at, duration: at + 0.5 * smooth((4.25 - t) / 0.4) },
      still: false,
    }
  }
  const [move, at] = POSES[who]
  const into = Math.min(smooth(t / STOP), smooth((GO + 0.4 - t) / 0.4))
  return { cue: { move, t: at * into, duration: 9 }, still: t > STOP && t < GO }
}
