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
      <h1
        className={cn(
          'font-display gold-text leading-[0.95]',
          size === 'sm' && 'text-2xl md:text-3xl',
          size === 'md' && 'text-4xl md:text-6xl',
          big && 'text-5xl md:text-8xl',
        )}
      >
        Wilderdash
      </h1>
      <p
        className={cn(
          'font-display text-secondary-foreground',
          big ? 'text-xl md:text-3xl mt-3' : 'text-sm md:text-lg mt-2',
        )}
      >
        <span className="inline-block rounded-md bg-secondary px-3 py-0.5 shadow-[0_3px_0_var(--shade)]">
          The Bluffing Game Show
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
      DEMO MODE — practice room with robot players. Scores here are not the real game.
    </div>
  )
}
