import type { PublicPlayer, PublicRound } from '@/lib/types'
import { rankPlayers } from '@/lib/game-logic'
import { championNamedAt } from './finale'
import { reactions } from './reactions'
import { PageCast } from './PageCast'
import { stageOrder } from './program'

// Shared screens show the cast only once the truth has been revealed.
export function ScoreCast({ round }: { round: PublicRound }) {
  const result = reactions(round)
  const who = stageOrder.find((n) => result[n]) ?? 'Ashley'
  return <PageCast who={who} size="company" story="wave" className="standings" responses={result} />
}
/** The cast idles while the podium builds up, and celebrates when the champion's name lands. */
export function FinalCast({ players }: { players: PublicPlayer[] }) {
  const ranked = rankPlayers(players)
  const responses: Record<string, 'victory' | 'pack' | 'wave'> = {}
  for (const player of ranked) {
    if (!player.profile) continue
    responses[player.profile] =
      player.place === 1
        ? 'victory'
        : player.place === ranked[ranked.length - 1].place
          ? 'pack'
          : 'wave'
  }
  return (
    <PageCast
      who="Trey"
      size="company"
      story="wave"
      className="standings"
      responses={responses}
      celebrateAfter={championNamedAt(players)}
    />
  )
}
