import type { PublicRound } from '@/lib/types'
import { cn } from '@/lib/utils'

export function RoundHeader({
  round,
  totalRounds,
  large,
  compact,
  hero,
}: {
  round: PublicRound
  totalRounds: number
  large?: boolean
  /** Smaller prompt and poster on the TV once the ballot needs the room (read, vote, reveal). */
  compact?: boolean
  /** Bigger prompt on the TV while players write answers, so it reads from across the room. */
  hero?: boolean
}) {
  return (
    <div className="text-center space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="rounded-full bg-secondary px-3 py-0.5 text-xs md:text-sm font-bold uppercase tracking-widest">
          Round {round.number} of {totalRounds}
        </span>
        <span className="rounded-full bg-accent text-accent-foreground px-3 py-0.5 text-xs md:text-sm font-bold uppercase tracking-widest">
          {round.category}
        </span>
        {round.isFinal && (
          <span className="rounded-full bg-primary text-primary-foreground px-3 py-0.5 text-xs md:text-sm font-black uppercase tracking-widest animate-pulse motion-reduce:animate-none">
            Final round · Double points
          </span>
        )}
      </div>
      {round.poster && (
        <img
          src={round.poster}
          className={cn(
            'mx-auto rounded-lg shadow-lg',
            // A set height on the TV, so nothing below moves when the original poster loads.
            large && compact ? 'h-[22vh]' : 'max-h-[38vh]',
          )}
          alt={round.reveal ? round.prompt : 'Mystery movie artwork without lettering'}
        />
      )}
      <h2
        className={cn(
          'font-display gold-text break-words',
          large
            ? compact
              ? 'text-4xl md:text-5xl'
              : hero
                ? 'text-6xl md:text-7xl 2xl:text-8xl'
                : 'text-5xl md:text-7xl'
            : 'text-3xl',
        )}
      >
        {round.prompt}
      </h2>
      <p
        className={cn(
          'text-muted-foreground',
          large ? (compact ? 'text-xl' : hero ? 'text-3xl' : 'text-2xl') : 'text-base',
        )}
      >
        {round.question}
      </p>
    </div>
  )
}

export function phaseLabel(phase: PublicRound['phase']) {
  return {
    bluff: 'Write your answer',
    review: 'Host is checking answers',
    read: 'Reading the answers',
    vote: 'Vote for the truth',
    reveal: 'The reveal',
  }[phase]
}
