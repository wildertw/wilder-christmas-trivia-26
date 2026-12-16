import { cn } from '@/lib/utils'

export function ShowTitle({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const big = size === 'lg'
  return (
    <div className={cn('text-center select-none', className)}>
      <p
        className={cn(
          'font-display uppercase tracking-[0.3em] text-accent',
          big ? 'text-base md:text-xl' : 'text-[0.65rem] md:text-xs',
        )}
      >
        The Wilder Family Presents
      </p>
      <h1
        className={cn(
          'font-display gold-text leading-[0.95]',
          size === 'sm' && 'text-2xl md:text-3xl',
          size === 'md' && 'text-4xl md:text-6xl',
          big && 'text-5xl md:text-8xl',
        )}
      >
        Christmas
        <br />
        Balderdash
      </h1>
      <p
        className={cn(
          'font-display text-secondary-foreground',
          big ? 'text-2xl md:text-4xl mt-2' : 'text-sm md:text-lg mt-1',
        )}
      >
        <span className="inline-block rounded-md bg-secondary px-3 py-0.5 shadow-[0_3px_0_var(--red-deep)]">
          ★ 2026 ★
        </span>
      </p>
    </div>
  )
}

export function Bulbs({ className }: { className?: string }) {
  return <div aria-hidden className={cn('bulbs', className)} />
}

export function DemoBanner() {
  return (
    <div
      role="note"
      className="bg-primary text-primary-foreground text-center text-sm font-bold py-1.5 px-3 tracking-wide"
    >
      DEMO MODE — practice room with robot elves. Scores here are not the real game.
    </div>
  )
}
