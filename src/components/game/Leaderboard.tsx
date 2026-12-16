import { rankPlayers } from '@/lib/game-logic'
import type { PublicPlayer } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Bot, Crown } from 'lucide-react'
import { Avatar } from './Avatar'

export function Leaderboard({
  players,
  highlightId,
  large,
  title = 'Leaderboard',
}: {
  players: PublicPlayer[]
  highlightId?: string | null
  large?: boolean
  title?: string
}) {
  const ranked = rankPlayers(players)
  return (
    <section aria-label={title} className="card-panel p-4">
      <h2 className={cn('font-display text-primary mb-3', large ? 'text-3xl' : 'text-lg')}>
        {title}
      </h2>
      {ranked.length === 0 ? (
        <p className="text-muted-foreground">No players yet.</p>
      ) : (
        <ol className="space-y-1.5">
          {ranked.map((p) => (
            <li
              key={p.id}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-1.5',
                p.place === 1 && p.score > 0 ? 'bg-primary/20' : 'bg-black/15',
                highlightId === p.id && 'ring-2 ring-primary',
                large && 'text-2xl py-2.5',
              )}
            >
              <span className="w-7 font-display text-primary tabular-nums">{p.place}</span>
              <Avatar profile={p.profile} name={p.name} size={large ? 'md' : 'sm'} />
              <span className="flex-1 truncate font-medium">
                {p.name}
                {p.isBot && <Bot className="inline size-4 ml-1 opacity-70" aria-label="demo bot" />}
                {!p.online && <span className="ml-2 text-xs text-muted-foreground">(away)</span>}
              </span>
              {p.place === 1 && p.score > 0 && (
                <Crown className="size-5 text-primary" aria-label="leader" />
              )}
              <span className="font-display tabular-nums">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
