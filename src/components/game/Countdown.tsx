import { useCountdown } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Pause, Timer } from 'lucide-react'

export function Countdown({
  endsAt,
  pausedRemainingMs,
  clockOffset,
  size = 'md',
  className,
}: {
  endsAt: string | null
  pausedRemainingMs: number | null
  clockOffset: number
  size?: 'md' | 'lg'
  className?: string
}) {
  const { seconds, paused } = useCountdown(endsAt, pausedRemainingMs, clockOffset)
  if (seconds == null) return null
  const urgent = !paused && seconds <= 10
  const mm = Math.floor(seconds / 60)
  const ss = String(seconds % 60).padStart(2, '0')
  return (
    <div
      role="timer"
      aria-label={paused ? `Timer paused at ${seconds} seconds` : `${seconds} seconds left`}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border-2 font-display tabular-nums',
        size === 'lg' ? 'px-6 py-2 text-5xl md:text-7xl' : 'px-4 py-1 text-2xl',
        paused
          ? 'border-muted-foreground text-muted-foreground'
          : urgent
            ? 'border-secondary bg-secondary text-secondary-foreground animate-pulse motion-reduce:animate-none'
            : 'border-primary text-primary',
        className,
      )}
    >
      {paused ? (
        <Pause className={size === 'lg' ? 'size-10' : 'size-5'} aria-hidden />
      ) : (
        <Timer className={size === 'lg' ? 'size-10' : 'size-5'} aria-hidden />
      )}
      {mm}:{ss}
    </div>
  )
}
