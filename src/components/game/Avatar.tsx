import { cn } from '@/lib/utils'

const SIZES = {
  xs: 'size-6 text-[0.65rem]',
  sm: 'size-8 text-xs',
  md: 'size-11 text-base',
  lg: 'size-16 text-2xl',
  xl: 'size-24 text-4xl',
} as const

const HUES = [20, 55, 150, 185, 225, 260, 300, 345]

/** A steady color for a name, so a player looks the same on every screen. */
function hueOf(name: string) {
  let n = 0
  for (const c of name.trim().toLowerCase()) n = (n * 31 + c.codePointAt(0)!) >>> 0
  // Mix the high bits in, or short names mostly land on the same few colors.
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0
  return HUES[(n >>> 16) % HUES.length]
}

/** The player's initial in a colored circle. Decorative: the name is always shown nearby. */
export function Avatar({
  name,
  size = 'sm',
  className,
}: {
  name: string
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-display text-white ring-2 ring-white/70 align-middle',
        SIZES[size],
        className,
      )}
      style={{ background: `oklch(0.48 0.13 ${hueOf(name)})` }}
    >
      {([...name.trim()][0] ?? '?').toUpperCase()}
    </span>
  )
}

/** Avatar + name pill used in lists of public identities (reveal voters, authors, awards). */
export function PlayerChip({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-black/25 py-0.5 pl-0.5 pr-2.5',
        className,
      )}
    >
      <Avatar name={name} size="xs" />
      <span className="font-medium">{name}</span>
    </span>
  )
}
