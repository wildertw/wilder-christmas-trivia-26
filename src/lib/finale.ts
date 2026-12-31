import { podium, rankPlayers } from './game-logic'
import type { PublicPlayer } from './types'

/** The champion screen: the podium rises from last to first, then the name lands. */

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

/** When the champion is named: the confetti and the leaderboard wait for it. */
export const championNamedAt = (players: PublicPlayer[]) =>
  finaleBeats(podium(rankPlayers(players)).map((p) => p.place)).nameMs
