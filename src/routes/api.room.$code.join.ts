import { createFileRoute } from '@tanstack/react-router'
import { joinRoom } from '@/server/game'
import { handle, readJson } from '@/server/security'

// POST /api/room/:code/join — anonymous join; returns a per-player token for reconnects.
export const Route = createFileRoute('/api/room/$code/join')({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () =>
          joinRoom(params.code, await readJson(request), request.headers.get('x-player-token')),
        ),
    },
  },
})
