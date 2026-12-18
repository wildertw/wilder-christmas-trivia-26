import { createFileRoute } from '@tanstack/react-router'
import { signOutPlayer } from '@/server/game'
import { handle } from '@/server/security'

// POST /api/room/:code/leave — sign this phone's player out (they left the page mid-round).
export const Route = createFileRoute('/api/room/$code/leave')({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () => signOutPlayer(params.code, request.headers.get('x-player-token'))),
    },
  },
})
