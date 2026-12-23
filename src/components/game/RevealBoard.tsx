import { ballotLetter } from '@/lib/game-logic'
import type { PublicRound } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CheckCircle2, Users } from 'lucide-react'
import { Avatar, PlayerChip } from './Avatar'

const REASON_LABEL = {
  correct_answer: 'knew it',
  correct_vote: 'spotted the truth',
  fooled: 'fooled players',
} as const

export function RevealBoard({ round, large }: { round: PublicRound; large?: boolean }) {
  const r = round.reveal
  if (!r) return null
  // Keep the locked ballot order and letters. (Sorting the truth to the top made it look
  // like the answer was always "A".)
  const options = r.options
  // Same idea as the ballot: tighten the TV cards when there are many answers.
  const dense = large && options.length > 6
  return (
    <div className="space-y-4">
      <div className="answer-card p-4 pop-in">
        <p className="text-xs font-bold uppercase tracking-widest opacity-70">The real answer</p>
        {/* A crowded TV board uses a smaller answer, which leaves room for the family above it. */}
        <p
          className={cn(
            'font-display',
            dense ? 'text-3xl md:text-4xl' : large ? 'text-3xl md:text-5xl' : 'text-xl',
          )}
        >
          {r.answer}
        </p>
        {r.correctPlayers.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-medium">
            <span>Knew it outright:</span>
            {r.correctTags.map((t) => (
              <PlayerChip key={t.id} profile={t.profile} name={t.name} />
            ))}
          </div>
        )}
      </div>
      <ul
        className={cn(
          'grid',
          dense ? 'gap-2' : 'gap-3',
          large && 'md:grid-cols-2',
          large && options.length > 8 && '2xl:grid-cols-3',
        )}
      >
        {options.map((o, i) => (
          <li
            key={o.id}
            style={{ animationDelay: `${i * 90}ms` }}
            className={cn(
              'card-panel pop-in',
              dense ? 'p-2.5' : 'p-3',
              o.isTruth && 'border-primary bg-primary/15 ring-2 ring-primary',
            )}
          >
            <p
              className={cn(
                'font-semibold',
                large ? (dense ? 'text-xl' : 'text-2xl') : 'text-base',
              )}
            >
              <span className="font-display text-primary mr-2">{ballotLetter(i)}</span>
              {o.isTruth && (
                <CheckCircle2 className="inline size-5 mr-1 text-primary" aria-hidden />
              )}
              {o.text}
            </p>
            <div className="text-sm text-muted-foreground mt-1 flex flex-wrap items-center gap-1.5">
              {o.isTruth ? (
                'TRUTH'
              ) : (
                <>
                  <span>Bluff by</span>
                  {o.authorTags.length
                    ? o.authorTags.map((t) => (
                        <PlayerChip
                          key={t.id}
                          profile={t.profile}
                          name={t.name}
                          className="text-foreground"
                        />
                      ))
                    : 'unknown'}
                </>
              )}
            </div>
            <div className="text-sm mt-1.5 flex flex-wrap items-center gap-1.5">
              <Users className="size-4" aria-hidden />
              {o.voterTags.length ? (
                <>
                  <span>Picked by</span>
                  {o.voterTags.map((t) => (
                    <PlayerChip key={t.id} profile={t.profile} name={t.name} />
                  ))}
                </>
              ) : (
                'Nobody picked this'
              )}
            </div>
          </li>
        ))}
      </ul>
      {r.awards.length > 0 && (
        <div className="card-panel p-3">
          <h3 className="font-display text-primary mb-2">
            Points this round{round.multiplier > 1 ? ' (DOUBLE!)' : ''}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {r.awards.map((a) => (
              <li
                key={a.playerId}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/25 py-1 pl-1 pr-3 text-sm"
              >
                <Avatar profile={a.profile} name={a.name} size="xs" />
                <strong>{a.name}</strong> +{a.points}{' '}
                <span className="text-muted-foreground">
                  ({a.reasons.map((x) => REASON_LABEL[x.reason]).join(', ')})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
