import { createFileRoute } from '@tanstack/react-router'
import { getPublicState } from '@/server/game'
import { handle } from '@/server/security'

// GET /api/room/:code/state — public room state (TV + players). Never includes the answer before reveal.
export const Route = createFileRoute('/api/room/$code/state')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(() => getPublicState(params.code, request.headers.get('x-player-token'))),
    },
  },
})
