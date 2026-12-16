import { createFileRoute } from '@tanstack/react-router'
import { getHostState, hostAction } from '@/server/game'
import { handle, readJson } from '@/server/security'

// GET  /api/room/:code/host — host-only state (includes the current answer + submissions).
// POST /api/room/:code/host — host-only actions (start, advance, pause, approve, ...).
export const Route = createFileRoute('/api/room/$code/host')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        handle(() => getHostState(params.code, request.headers.get('x-host-token'))),
      POST: ({ request, params }) =>
        handle(async () =>
          hostAction(params.code, request.headers.get('x-host-token'), await readJson(request)),
        ),
    },
  },
})
