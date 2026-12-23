import type { PublicRound } from '@/lib/types'
import type { Name } from './faces'
import type { Move } from './moves'

export type Reactions = Partial<Record<Name, Move>>

// A missing vote is not a wrong vote. If two reactions apply, play the higher priority one.
export function reactions(round: Pick<PublicRound, 'phase' | 'reveal'>): Reactions {
  const result: Reactions = {}
  if (round.phase !== 'reveal' || !round.reveal) return result
  for (const option of round.reveal.options) {
    for (const { profile } of option.voterTags)
      if (profile) result[profile] = option.isTruth ? 'victory' : 'oops'
  }
  for (const award of round.reveal.awards) {
    if (!award.profile) continue
    if (award.reasons.some((r) => r.reason === 'fooled' && r.points > 0))
      result[award.profile] = 'bluff'
    if (award.reasons.some((r) => r.reason !== 'fooled' && r.points > 0))
      result[award.profile] = 'victory'
  }
  for (const { profile } of round.reveal.correctTags) if (profile) result[profile] = 'victory'
  return result
}
