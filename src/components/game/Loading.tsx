import { Bulbs } from './ShowTitle'

export function Loading({ caption = 'Joining the room…' }: { caption?: string }) {
  return (
    <div className="mx-auto max-w-sm space-y-4 py-10 text-center" role="status">
      <Bulbs />
      <p className="font-display text-primary">{caption}</p>
    </div>
  )
}
