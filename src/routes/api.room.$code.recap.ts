import { createFileRoute } from '@tanstack/react-router'
import { getRecap } from '@/server/game'
import { handle } from '@/server/security'

// GET /api/room/:code/recap: public, every revealed round, but only once the game is finished.
export const Route = createFileRoute('/api/room/$code/recap')({
  server: { handlers: { GET: ({ params }) => handle(() => getRecap(params.code)) } },
})
