import { podium, rankPlayers } from '@/lib/game-logic'
import type { PublicPlayer } from '@/lib/types'
import type { Responses } from './program'

/**
 * The champion screen. The podium rises from last to first, the name lands, and only then does the
 * cast celebrate: the champion takes centre stage, everyone else makes room, and last place packs
 * up and leaves by the nearest side, behind the others.
 */
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))

/** When each podium place rises, and when the champion's name lands, in ms from the start. */
export function finaleBeats(places: readonly number[]) {
  const rising = [...new Set(places)].sort((a, b) => b - a)
  const at = (place: number) => 400 + Math.max(0, rising.indexOf(place)) * 700
  return { at, nameMs: at(1) + 650 }
}

/**
 * Left-to-right order (CSS `order`) of the podium, best first: first place in the middle, then the
 * rest to its left and right in turn, so the middle stays the middle however many people tie.
 */
export function podiumOrder(places: readonly number[]) {
  const firsts = places.filter((p) => p === 1).length
  return places.map((p, i) => {
    const n = i - firsts + 1
    return p === 1 ? 0 : n % 2 ? -n : n
  })
}

/** When the champion is named: the cast, the confetti and the leaderboard all wait for it. */
export const championNamedAt = (players: PublicPlayer[]) =>
  finaleBeats(podium(rankPlayers(players)).map((p) => p.place)).nameMs

/** One round of the champion's victory jumps, in seconds. */
export const CHEER = 3
/**
 * How far into a cheer the champion is, or null between cheers: two to start with, then an encore
 * every ten seconds for as long as the screen is up.
 */
export function cheer(t: number): number | null {
  const since = t - 0.5
  if (since < 0) return null
  if (since < 2 * CHEER) return since % CHEER
  const encore = ((since - 2 * CHEER) % 10) - 7
  return encore >= 0 ? encore : null
}

const LEAVES = 2.8
/** Seconds from picking up the suitcase to being out of sight. */
const GONE = 5.2
/** True while people are moving about, so the cast is drawn at the full rate. */
export const finaleBusy = (t: number) => t < 13 || cheer(t) !== null

export type Spot = {
  x: number
  scale: number
  walk: number
  /** Depth: the champion in front, leavers behind. */
  front: number
  /** Seconds into packing up, for someone who is leaving. */
  packing?: number
  exit: -1 | 1
  gone: boolean
}

/**
 * Where everyone stands `t` seconds into the celebration, as a share of the width. `homes` is the
 * usual row, `edge` how close to the side someone can stand, `step` how far apart people stand. Two
 * rows (`narrow`), or too many champions for the middle, celebrate where they are.
 */
export function finaleSpots(
  homes: readonly number[],
  roles: readonly (Responses[keyof Responses] | undefined)[],
  t: number,
  edge: number,
  narrow = false,
  step = 0.1,
): Spot[] {
  const champions = roles.filter((r) => r === 'victory').length
  const leavers = roles.filter((r) => r === 'pack').length
  const centre = !narrow && champions <= 3
  const gap = !centre
    ? 0
    : Math.min(0.5 - edge, champions ? step + (step / 2) * (champions - 1) : step / 2)
  const part = smooth(t / 0.7)
  // Once the last one is out of sight, whoever is left closes up around the champion.
  const regroup = leavers && centre ? smooth((t - LEAVES - 0.3 * (leavers - 1) - GONE) / 1.1) : 0
  const room = 0.5 - gap - edge
  const seen = { champion: 0, leaver: 0 }
  const stays = (i: number) => roles[i] !== 'victory' && roles[i] !== 'pack'
  return homes.map((home, i): Spot => {
    const exit = home < 0.5 ? -1 : 1
    const still = { scale: 1, walk: 0, front: 0, exit, gone: false } as const
    if (roles[i] === 'victory') {
      const nth = seen.champion++
      if (!centre) return { ...still, x: home, scale: 1 + 0.15 * part, front: 1 }
      const target = 0.5 + (nth - (champions - 1) / 2) * step
      return {
        ...still,
        x: home + (target - home) * part,
        scale: 1 + 0.3 * part,
        walk: Math.sin(part * Math.PI),
        front: 1,
      }
    }
    // Distance from the middle, squeezed outwards to make room.
    const out = Math.abs(home - 0.5)
    const aside = centre ? gap + (out * room) / (0.5 - edge) : out
    const x = 0.5 + exit * (out + (aside - out) * part)
    if (roles[i] === 'pack') {
      const packing = t - LEAVES - 0.3 * seen.leaver++
      if (packing < 0) return { ...still, x, walk: 0.6 * Math.sin(part * Math.PI) }
      const away = smooth((packing - 2.11) / 3.01)
      return {
        ...still,
        x: x + ((exit < 0 ? -0.15 : 1.15) - x) * away,
        walk: smooth((packing - 2.04) / 0.32),
        front: -1,
        packing,
        gone: packing >= GONE,
      }
    }
    const side = homes.flatMap((h, k) => (stays(k) && h < 0.5 === home < 0.5 ? [k] : []))
    const nth = side.filter((k) => Math.abs(homes[k] - 0.5) < out).length
    const close = 0.5 + exit * (gap + nth * Math.min(step, room / Math.max(1, side.length - 1)))
    return {
      ...still,
      x: x + (close - x) * regroup,
      walk:
        0.6 *
        Math.sin((regroup || part) * Math.PI) *
        (Math.abs(close - x) > 0.01 || !regroup ? 1 : 0),
    }
  })
}
