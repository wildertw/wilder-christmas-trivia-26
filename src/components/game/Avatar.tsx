import type { CSSProperties } from 'react'
import { profileSpritePosition, type ProfileKey } from '@/lib/game-logic'
import { cn } from '@/lib/utils'
import { AVATAR_THEMES, useAvatarTheme } from './avatar-themes'

export const AVATAR_SPRITE = AVATAR_THEMES[0]

function tile(sprite: string, profile: ProfileKey): CSSProperties {
  return {
    backgroundImage: `url(${sprite})`,
    backgroundSize: '300% 300%',
    backgroundPosition: profileSpritePosition(profile),
    backgroundRepeat: 'no-repeat',
  }
}

const SIZES = {
  xs: 'size-6 text-[0.65rem]',
  sm: 'size-8 text-xs',
  md: 'size-11 text-base',
  lg: 'size-16 text-2xl',
  xl: 'size-24 text-4xl',
} as const

/**
 * Circular player portrait. Family profiles use one tile of a 3×3 sprite and cycle through the
 * portrait sets in AVATAR_THEMES, all in step; guests and demo bots get a gold initial instead. Decorative by default because the name is always shown nearby.
 */
export function Avatar({
  profile,
  name,
  size = 'sm',
  className,
  label,
}: {
  profile?: ProfileKey | null
  name: string
  size?: keyof typeof SIZES
  className?: string
  /** Set to give the avatar its own accessible name (when no visible name sits next to it). */
  label?: string
}) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const }
  const theme = useAvatarTheme()
  if (profile) {
    return (
      <span
        {...a11y}
        data-profile={profile}
        data-theme={theme.current}
        className={cn(
          'relative inline-block shrink-0 overflow-hidden rounded-full ring-2 ring-primary/80 bg-black/30 align-middle',
          SIZES[size],
          className,
        )}
        style={tile(AVATAR_THEMES[theme.previous ?? theme.current], profile)}
      >
        {theme.previous != null && (
          // Keyed by theme so each change mounts a fresh layer that fades in over the old set.
          <span
            key={theme.current}
            className="absolute inset-0 animate-in fade-in duration-1000"
            style={tile(AVATAR_THEMES[theme.current], profile)}
          />
        )}
      </span>
    )
  }
  return (
    <span
      {...a11y}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full bg-secondary font-display text-secondary-foreground ring-2 ring-border align-middle',
        SIZES[size],
        className,
      )}
    >
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}

/** Avatar + name pill used in lists of public identities (reveal voters, authors, awards). */
export function PlayerChip({
  profile,
  name,
  className,
}: {
  profile?: ProfileKey | null
  name: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-black/25 py-0.5 pl-0.5 pr-2.5',
        className,
      )}
    >
      <Avatar profile={profile} name={name} size="xs" />
      <span className="font-medium">{name}</span>
    </span>
  )
}
