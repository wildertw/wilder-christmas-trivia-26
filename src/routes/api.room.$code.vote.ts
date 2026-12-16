import { createFileRoute } from '@tanstack/react-router'
import { castVote } from '@/server/game'
import { handle, readJson } from '@/server/security'

// POST /api/room/:code/vote — one vote per player per round; self-votes rejected server-side.
export const Route = createFileRoute('/api/room/$code/vote')({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () =>
          castVote(params.code, request.headers.get('x-player-token'), await readJson(request)),
        ),
    },
  },
})
