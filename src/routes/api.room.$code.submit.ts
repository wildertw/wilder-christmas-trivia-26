import { createFileRoute } from '@tanstack/react-router'
import { submitAnswer } from '@/server/game'
import { handle, readJson } from '@/server/security'

// POST /api/room/:code/submit — a player's answer for the current round.
export const Route = createFileRoute('/api/room/$code/submit')({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        handle(async () =>
          submitAnswer(params.code, request.headers.get('x-player-token'), await readJson(request)),
        ),
    },
  },
})
