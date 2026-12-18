import { ballotLetter } from '@/lib/game-logic'
import type { BallotEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Lettered, anonymous ballot in the server's stored order. Used by the TV and the host so both
 * show exactly the same letters as the phones. Never shows the truth or authors.
 */
export function BallotBoard({
  ballot,
  large,
  annotate,
}: {
  ballot: BallotEntry[]
  large?: boolean
  /** Optional per-option note (host answer key, only when the host opts in). */
  annotate?: (id: string) => React.ReactNode
}) {
  // Big parties make long ballots; tighten the TV cards so every letter fits on one screen.
  const dense = large && ballot.length > 6
  return (
    <ol
      className={cn(
        'grid',
        large ? (dense ? 'gap-3 md:grid-cols-2' : 'gap-4 md:grid-cols-2') : 'gap-1.5',
        large && ballot.length > 8 && '2xl:grid-cols-3',
      )}
      aria-label="Ballot"
    >
      {ballot.map((o, i) => (
        <li
          key={o.id}
          style={large ? { animationDelay: `${i * 100}ms` } : undefined}
          className={cn(
            'flex items-start',
            large
              ? cn('card-panel pop-in', dense ? 'p-3 gap-3' : 'p-5 gap-4')
              : 'rounded bg-black/20 px-3 py-2 gap-2',
          )}
        >
          <span
            className={cn(
              'font-display text-primary shrink-0',
              large ? (dense ? 'text-3xl' : 'text-4xl') : 'w-6',
            )}
          >
            {ballotLetter(i)}
          </span>
          <span
            className={cn(
              'flex-1',
              large &&
                (dense
                  ? 'text-xl md:text-2xl font-semibold'
                  : 'text-2xl md:text-3xl font-semibold'),
            )}
          >
            {o.text}
            {annotate?.(o.id)}
          </span>
        </li>
      ))}
    </ol>
  )
}
