import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from 'react'
import { PLAYER_COLORS, textOn } from '@/lib/player-colors'
import { cn } from '@/lib/utils'

type Colors = ReadonlyMap<string, string>
const PlayerColors = createContext<Colors>(new Map())

/** Tells every card and avatar inside which color each player has. Names are unique in a room. */
export function PlayerColorsProvider({
  players,
  children,
}: {
  players: { name: string; color?: number | null }[]
  children: ReactNode
}) {
  const key = JSON.stringify(players.map((p) => [p.name, p.color ?? null]))
  const colors = useMemo(
    () =>
      new Map(
        (JSON.parse(key) as [string, number | null][]).flatMap(([name, i]) =>
          i != null && PLAYER_COLORS[i] ? [[name, PLAYER_COLORS[i]] as const] : [],
        ),
      ),
    [key],
  )
  return <PlayerColors.Provider value={colors}>{children}</PlayerColors.Provider>
}

/** A player's solid card in their color, with readable text. Gray for a former player. */
export function usePlayerCard() {
  const colors = useContext(PlayerColors)
  return (name: string): CSSProperties & { background: string } => {
    const color = colors.get(name)
    return color
      ? { background: color, color: textOn(color) }
      : { background: '#2a3250', color: '#ffffff' }
  }
}

const SIZES = {
  xs: 'size-6 text-[0.65rem]',
  sm: 'size-8 text-xs',
  md: 'size-11 text-base',
  lg: 'size-16 text-2xl',
  xl: 'size-24 text-4xl',
} as const

/** The player's initial on their color. Decorative: the name is always shown nearby. */
export function Avatar({
  name,
  size = 'sm',
  className,
}: {
  name: string
  size?: keyof typeof SIZES
  className?: string
}) {
  const card = usePlayerCard()
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-display ring-2 ring-current/70 align-middle',
        SIZES[size],
        className,
      )}
      style={card(name)}
    >
      {([...name.trim()][0] ?? '?').toUpperCase()}
    </span>
  )
}

/** Avatar + name pill used in lists of public identities (reveal voters, authors, awards). */
export function PlayerChip({
  name,
  className,
  children,
}: {
  name: string
  className?: string
  children?: ReactNode
}) {
  const card = usePlayerCard()
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5',
        className,
      )}
      style={card(name)}
    >
      <Avatar name={name} size="xs" />
      <span className="font-medium">{name}</span>
      {children}
    </span>
  )
}
