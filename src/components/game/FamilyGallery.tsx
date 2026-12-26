import { FAMILIES, PROFILES, type FamilyKey, type ProfileKey } from '@/lib/game-logic'
import { cn } from '@/lib/utils'
import { Avatar } from './Avatar'
import { AVATAR_THEMES } from './avatar-themes'

/**
 * A whole family in a row. Each person is shifted one portrait set from the last, so everyone
 * wears a different Christmas movie at once, and the row moves on together with every other avatar.
 */
export function FamilyCast({
  family,
  size = 'xl',
  className,
  avatarClassName,
}: {
  family: FamilyKey
  size?: 'lg' | 'xl'
  className?: string
  /** Extra classes per portrait, e.g. a larger size from a breakpoint up. */
  avatarClassName?: string
}) {
  const { members } = FAMILIES.find((f) => f.key === family)!
  return (
    <ul className={cn('flex flex-wrap justify-center gap-x-5 gap-y-4', className)}>
      {members.map((profile) => (
        <li key={profile} className="flex flex-col items-center gap-1.5">
          <Avatar
            profile={profile}
            name={profile}
            size={size}
            themeOffset={PROFILES.indexOf(profile)}
            className={cn('ring-4', avatarClassName)}
          />
          <span className="font-display text-sm text-primary">{profile}</span>
        </li>
      ))}
    </ul>
  )
}

/** One person in every themed portrait set, each labeled with its movie. */
export function ThemeGallery({ profile, className }: { profile: ProfileKey; className?: string }) {
  return (
    <ul className={cn('grid grid-cols-2 gap-3 text-left', className)}>
      {AVATAR_THEMES.map(({ name }, i) =>
        i === 0 ? null : (
          <li key={i} className="flex items-center gap-3 rounded-md bg-black/20 p-2">
            <Avatar profile={profile} name={profile} size="lg" theme={i} />
            <span className="text-sm font-medium leading-tight">{name}</span>
          </li>
        ),
      )}
    </ul>
  )
}
