import { createFileRoute } from '@tanstack/react-router'
import { listGameRecords } from '@/server/game'
import { handle } from '@/server/security'

// GET /api/room/:code/games: host-only record of every answer, in this game and saved ones.
export const Route = createFileRoute('/api/room/$code/games')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(() => listGameRecords(params.code, request.headers.get('x-host-token'))),
    },
  },
})
